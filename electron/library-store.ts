import { moveCardsToTrash } from './trash-store';
import { randomUUID } from 'node:crypto';
import {
  cardSchema, saveCardsSchema, libraryStateSchema, DEFAULT_LIBRARY_STATE, tagMutationSchema, idSchema,
  createProfileSchema, profileTrashSchema, createDeckSchema, selectDeckSchema, deckCardsSchema,
  type CardDefinition, type Library, type LibraryState, type Tag, type ProfileSummary, type Deck, type ProfileTrashEntry,
} from '../src/shared/contracts';
import { normalizeText } from '../src/shared/library';
import { castingLevels } from '../src/shared/casting';
import type { AppStore } from './store';
import { transaction } from './migrations';
import { UserInputError } from './errors';

interface CardRow {
  id: string; name: string; image_asset_id: string | null; kind: string; spell_level: number | null;
  attributes_json: string; created_at: string; updated_at: string;
}
export interface AssetRecord {
  id: string; relative_path: string; sha256: string; mime_type: string;
  width: number; height: number; original_name: string | null;
}

export class LibraryStore {
  readonly db;
  constructor(store: Pick<AppStore, 'db'>) { this.db = store.db; }

  getState(): LibraryState {
    const row = this.db.prepare("SELECT value_json FROM settings WHERE key='library_state'").get() as { value_json: string } | undefined;
    return row ? libraryStateSchema.parse(JSON.parse(row.value_json)) : structuredClone(DEFAULT_LIBRARY_STATE);
  }
  private writeState(state: LibraryState): void {
    this.db.prepare("INSERT INTO settings(key,value_json) VALUES ('library_state',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json").run(JSON.stringify(state));
  }
  saveState(input: unknown): LibraryState {
    const state = libraryStateSchema.parse(input);
    if (state.activeCharacterId && !this.db.prepare('SELECT id FROM character_profiles WHERE id=? AND id NOT IN (SELECT profile_id FROM profile_trash)').get(state.activeCharacterId)) throw new UserInputError('캐릭터를 찾을 수 없습니다.');
    if (state.viewScope === 'deck' && !state.activeCharacterId) throw new UserInputError('먼저 캐릭터를 선택해 주세요.');
    transaction(this.db, () => this.writeState(state));
    return state;
  }
  private readCard(row: CardRow): CardDefinition {
    const tags = this.db.prepare('SELECT tag_id FROM card_tags WHERE card_id=? ORDER BY rowid').all(row.id) as { tag_id: string }[];
    return cardSchema.parse({
      ...JSON.parse(row.attributes_json), id: row.id, name: row.name, kind: row.kind,
      imageAssetId: row.image_asset_id ?? undefined, spellLevel: row.spell_level ?? undefined,
      tags: tags.map(tag => tag.tag_id), createdAt: row.created_at, updatedAt: row.updated_at,
    });
  }
  private getCard(id: string): CardDefinition {
    const row = this.db.prepare('SELECT * FROM card_definitions WHERE id=? AND archived_at IS NULL').get(id) as CardRow | undefined;
    if (!row) throw new UserInputError('등록된 카드를 찾을 수 없습니다.');
    return this.readCard(row);
  }
  trashedCards(): CardDefinition[] {
    return (this.db.prepare('SELECT c.* FROM card_trash t JOIN card_definitions c ON c.id=t.card_id ORDER BY c.rowid')
      .all() as unknown as CardRow[]).flatMap(row => {
        try { return [this.readCard(row)]; } catch { return []; }
      });
  }
  getLibrary(): Library {
    const warnings: string[] = [];
    const cards: CardDefinition[] = [];
    for (const row of this.db.prepare('SELECT * FROM card_definitions WHERE archived_at IS NULL ORDER BY created_at,rowid').all() as unknown as CardRow[]) {
      try { cards.push(this.readCard(row)); }
      catch { warnings.push(`“${row.name}” 카드 정보를 읽지 못했습니다. 저장 데이터는 보존되어 있습니다.`); }
    }
    const tags = this.db.prepare(`SELECT t.id,t.name,COUNT(c.id) AS usageCount FROM tags t
      LEFT JOIN card_tags ct ON ct.tag_id=t.id LEFT JOIN card_definitions c ON c.id=ct.card_id AND c.archived_at IS NULL
      GROUP BY t.id ORDER BY t.name`).all() as unknown as Tag[];
    const profileRows = this.db.prepare('SELECT id,name,active_deck_id,class_id,level,ruleset FROM character_profiles WHERE id NOT IN (SELECT profile_id FROM profile_trash) ORDER BY rowid').all() as { id: string; name: string; active_deck_id: string | null; class_id:string|null; level:number;ruleset:'dnd5e_2014'|'homebrew' }[];
    const profiles: ProfileSummary[] = profileRows.map(row => ({ id: row.id, name: row.name, activeDeckId: row.active_deck_id ?? undefined,classId:row.class_id??undefined,level:row.level,ruleset:row.ruleset }));
    const decks = (this.db.prepare('SELECT id,character_id,name FROM decks WHERE id NOT IN (SELECT deck_id FROM deck_trash) AND character_id NOT IN (SELECT profile_id FROM profile_trash) ORDER BY rowid').all() as { id: string; character_id: string; name: string }[]).map(row => ({
      id: row.id, characterId: row.character_id, name: row.name,
      cardIds: (this.db.prepare('SELECT dc.card_id FROM deck_cards dc JOIN card_definitions c ON c.id=dc.card_id WHERE dc.deck_id=? AND c.archived_at IS NULL ORDER BY dc.position').all(row.id) as { card_id: string }[]).map(v => v.card_id),
    } satisfies Deck));
    const profileTrash = this.db.prepare(`
      SELECT 'profile' AS kind,p.id,p.name,NULL AS characterName FROM profile_trash t JOIN character_profiles p ON p.id=t.profile_id
      UNION ALL
      SELECT 'deck',d.id,d.name,p.name FROM deck_trash t JOIN decks d ON d.id=t.deck_id
      JOIN character_profiles p ON p.id=d.character_id WHERE p.id NOT IN (SELECT profile_id FROM profile_trash)
    `).all() as unknown as ProfileTrashEntry[];
    return { cards, tags, profiles, decks, profileTrash, libraryState: this.getState(), warnings };
  }
  saveCards(input: unknown, withinTransaction = false): Library {
    const { cards: drafts, registrationTarget, addToDeck, initialRules, libraryRules } = saveCardsSchema.parse(input);
    if (initialRules) throw new UserInputError('초기 사용 규칙은 통합 등록 경로에서 저장해 주세요.');
    const ids = drafts.flatMap(card => card.id ? [card.id] : []);
    if (new Set(ids).size !== ids.length) throw new UserInputError('같은 카드를 한 번에 두 번 수정할 수 없습니다.');
    const execute = () => {
      const state = this.getState();
      if (libraryRules && (state.activeCharacterId || drafts.length !== 1 || !drafts[0].id))
        throw new UserInputError('전체 라이브러리에서 기존 카드 한 장의 공통 비용을 수정해 주세요.');
      const profile = state.activeCharacterId ? this.db.prepare('SELECT id,active_deck_id FROM character_profiles WHERE id=?').get(state.activeCharacterId) as { id: string; active_deck_id: string | null } | undefined : undefined;
      const currentTarget = profile?.active_deck_id ? { characterId: profile.id, deckId: profile.active_deck_id } : null;
      if (drafts.some(card => !card.id) && registrationTarget !== undefined && (registrationTarget?.characterId !== currentTarget?.characterId || registrationTarget?.deckId !== currentTarget?.deckId)) throw new UserInputError('활성 캐릭터 또는 덱이 바뀌었습니다. 등록 창을 다시 열어 목적지를 확인해 주세요.');
      const target = registrationTarget === undefined ? currentTarget : registrationTarget;
      if (drafts.some(card => !card.id) && target && !this.db.prepare('SELECT id FROM decks WHERE id=? AND character_id=? AND id NOT IN (SELECT deck_id FROM deck_trash) AND character_id NOT IN (SELECT profile_id FROM profile_trash)').get(target.deckId, target.characterId)) throw new UserInputError('선택한 덱의 소유 캐릭터가 일치하지 않습니다.');
      for (const draft of drafts) {
        const existing = draft.id ? this.getCard(draft.id) : undefined;
        if (libraryRules) {
          if (existing?.updatedAt !== libraryRules.expectedCardVersion) throw new UserInputError('카드가 바뀌었습니다. 수정 화면을 다시 열어 주세요.');
          if (new Set(libraryRules.castOptions.map(option => option.id)).size !== libraryRules.castOptions.length)
            throw new UserInputError('사용 방식 ID가 중복됩니다.');
          for (const option of libraryRules.castOptions) {
            if (option.casting || option.costs.some(cost => cost.type === 'slot')) {
              try { castingLevels(draft, option); }
              catch (error) { throw new UserInputError((error as Error).message); }
            }
            for (const cost of option.costs) {
              if (cost.requirement || cost.reconnect || cost.type === 'slot' && (cost.autoBind || draft.spellLevel === 0)) continue;
              const old = existing.castOptions.find(original => original.id === option.id)?.costs.find(original => original.costKey === cost.costKey);
              if (JSON.stringify(old) !== JSON.stringify(cost)) throw new UserInputError('새 외부 비용에 자동 연결 식별 키 또는 클래스 슬롯을 지정해 주세요.');
            }
          }
        }
        const imageMode = draft.imageMode ?? (draft.imageAssetId && existing?.imageMode === 'none' ? 'full_card' : existing?.imageMode);
        if (draft.imageMode === 'none' && draft.imageAssetId) throw new UserInputError('이미지 없음과 이미지 파일을 함께 지정할 수 없습니다.');
        const imageAssetId = draft.imageMode === 'none' ? undefined : draft.imageAssetId ?? existing?.imageAssetId;
        const imageReference = imageMode !== 'none' && !imageAssetId ? existing?.imageReference : undefined;
        if (imageMode && (imageMode === 'none') === !!(imageAssetId || imageReference)) throw new UserInputError('이미지 표시 방식과 파일을 확인해 주세요.');
        if (imageAssetId && !this.getAsset(imageAssetId)) throw new UserInputError('가져온 이미지를 찾을 수 없습니다. 이미지를 다시 선택해 주세요.');
        for (const tag of draft.tags) if (!this.db.prepare('SELECT id FROM tags WHERE id=?').get(tag)) throw new UserInputError('삭제되었거나 존재하지 않는 태그입니다.');
        const now = new Date().toISOString();
        const card = cardSchema.parse({
          ...draft, id: existing?.id ?? randomUUID(), imageAssetId, imageReference,
          ownedResources: draft.ownedResources ?? existing?.ownedResources,
          imageMode, concentration: draft.concentration ?? existing?.concentration,
          ritual: draft.ritual ?? existing?.ritual, upcastEffect: draft.upcastEffect ?? existing?.upcastEffect,
          roles: [...new Set(draft.roles)], actions: [...new Set(draft.actions)], tags: [...new Set(draft.tags)],
          costStatus: libraryRules ? 'configured' : existing?.costStatus,
          castOptions: libraryRules?.castOptions ?? existing?.castOptions ?? [{ id: randomUUID(), label: '일반 사용', costs: [] }],
          createdAt: existing?.createdAt ?? now, updatedAt: now,
        });
        if (existing?.ritual && card.ritual === false) {
          const overrides = this.db.prepare('SELECT cast_options_json FROM character_cost_overrides WHERE card_id=?').all(card.id);
          const ritualOptions = card.castOptions.some(option => option.ritual) || overrides.some(row =>
            cardSchema.shape.castOptions.parse(JSON.parse(String(row.cast_options_json))).some(option => option.ritual));
          if (ritualOptions) throw new UserInputError('의식 시전용으로 지정된 사용 방식이 남아 있습니다. 카드 사용 규칙에서 해당 지정을 먼저 변경해 주세요.');
        }
        const { id, name, kind, spellLevel, createdAt, updatedAt, imageAssetId: assetId, ...attributes } = card;
        this.db.prepare(`INSERT INTO card_definitions(id,name,image_asset_id,kind,spell_level,attributes_json,created_at,updated_at)
          VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,image_asset_id=excluded.image_asset_id,
          kind=excluded.kind,spell_level=excluded.spell_level,attributes_json=excluded.attributes_json,updated_at=excluded.updated_at`)
          .run(id, name, assetId ?? null, kind, spellLevel ?? null, JSON.stringify(attributes), createdAt, updatedAt);
        this.db.prepare('DELETE FROM card_tags WHERE card_id=?').run(id);
        const insertTag = this.db.prepare('INSERT INTO card_tags(card_id,tag_id) VALUES (?,?)');
        for (const tagId of card.tags) insertTag.run(id, tagId);
        if (!existing && target && addToDeck !== false) this.db.prepare('INSERT INTO deck_cards(deck_id,card_id,position) VALUES (?,?,(SELECT COALESCE(MAX(position),-1)+1 FROM deck_cards WHERE deck_id=?))').run(target.deckId, id, target.deckId);
      }
    };
    if (withinTransaction) execute(); else transaction(this.db, execute);
    return this.getLibrary();
  }
  archiveCard(input: unknown): Library {
    const id = idSchema.parse(input);
    this.getCard(id);
    transaction(this.db, () => moveCardsToTrash(this.db,[id],randomUUID()));
    return this.getLibrary();
  }
  saveTag(input: unknown): Library {
    const value = tagMutationSchema.parse(input);
    const tags = this.db.prepare('SELECT id,name FROM tags').all() as { id: string; name: string }[];
    if (value.id && !tags.some(tag => tag.id === value.id)) throw new UserInputError('태그를 찾을 수 없습니다.');
    if (tags.some(tag => tag.id !== value.id && normalizeText(tag.name) === normalizeText(value.name))) throw new UserInputError('같은 이름의 태그가 이미 있습니다.');
    const now = new Date().toISOString();
    transaction(this.db, () => this.db.prepare(`INSERT INTO tags(id,name,created_at,updated_at) VALUES (?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,updated_at=excluded.updated_at`).run(value.id ?? randomUUID(), value.name, now, now));
    return this.getLibrary();
  }
  deleteTag(input: unknown): Library {
    const id = idSchema.parse(input);
    if (!this.db.prepare('SELECT id FROM tags WHERE id=?').get(id)) throw new UserInputError('태그를 찾을 수 없습니다.');
    transaction(this.db, () => {
      const affected = this.db.prepare('SELECT card_id FROM card_tags WHERE tag_id=?').all(id) as { card_id: string }[];
      this.db.prepare('DELETE FROM tags WHERE id=?').run(id);
      for (const { card_id } of affected) {
        this.db.prepare(`UPDATE card_definitions SET attributes_json=json_set(attributes_json,'$.tags',json((SELECT json_group_array(tag_id) FROM card_tags WHERE card_id=?))),updated_at=? WHERE id=?`)
          .run(card_id, new Date().toISOString(), card_id);
      }
      const state = this.getState();
      this.writeState({ ...state, tagIds: state.tagIds.filter(tagId => tagId !== id) });
    });
    return this.getLibrary();
  }
  createProfile(input: unknown): Library {
    const { name } = createProfileSchema.parse(input);
    transaction(this.db, () => {
      const id = randomUUID(); const deckId = randomUUID();
      this.db.prepare("INSERT INTO character_profiles(id,name,ruleset,level) VALUES (?,?,'dnd5e_2014',1)").run(id, name);
      this.db.prepare('INSERT INTO decks(id,character_id,name) VALUES (?,?,?)').run(deckId, id, '기본 덱');
      this.db.prepare('UPDATE character_profiles SET active_deck_id=? WHERE id=?').run(deckId, id);
      this.writeState({ ...this.getState(), activeCharacterId: id, viewScope: 'deck' });
    });
    return this.getLibrary();
  }
  changeProfileTrash(input: unknown): Library {
    const { kind, id, restore } = profileTrashSchema.parse(input);
    transaction(this.db, () => {
      if (kind === 'profile') {
        if (!this.db.prepare('SELECT id FROM character_profiles WHERE id=?').get(id)) throw new UserInputError('캐릭터를 찾을 수 없습니다.');
        if (restore) this.db.prepare('DELETE FROM profile_trash WHERE profile_id=?').run(id);
        else {
          this.db.prepare('INSERT OR IGNORE INTO profile_trash VALUES (?,?)').run(id, new Date().toISOString());
          const state = this.getState();
          if (state.activeCharacterId === id) this.writeState({ ...state, activeCharacterId: undefined, viewScope: 'library' });
        }
        return;
      }
      const deck = this.db.prepare(`SELECT d.character_id,p.active_deck_id FROM decks d JOIN character_profiles p ON d.character_id=p.id
        WHERE d.id=? AND p.id NOT IN (SELECT profile_id FROM profile_trash)`).get(id) as { character_id: string; active_deck_id: string | null } | undefined;
      if (!deck) throw new UserInputError('덱을 찾을 수 없습니다. 휴지통의 캐릭터는 먼저 복원해 주세요.');
      if (restore) {
        this.restoreDeck(id,deck.character_id);
      } else {
        this.db.prepare('INSERT OR IGNORE INTO deck_trash VALUES (?,?)').run(id, new Date().toISOString());
        if (deck.active_deck_id === id) {
          const replacement = this.db.prepare('SELECT id FROM decks WHERE character_id=? AND id NOT IN (SELECT deck_id FROM deck_trash) ORDER BY rowid LIMIT 1').get(deck.character_id);
          this.db.prepare('UPDATE character_profiles SET active_deck_id=? WHERE id=?').run(replacement ? String(replacement.id) : null, deck.character_id);
        }
      }
    });
    return this.getLibrary();
  }
  restoreDeck(id: string, characterId: string) {
    const restored = this.db.prepare(`DELETE FROM deck_trash WHERE deck_id=? AND EXISTS(
      SELECT 1 FROM decks WHERE id=? AND character_id=? AND character_id NOT IN (SELECT profile_id FROM profile_trash))`)
      .run(id,id,characterId);
    if (!restored.changes) throw new UserInputError('복원할 덱이 휴지통에 없습니다. 다시 확인해 주세요.');
    this.db.prepare('UPDATE character_profiles SET active_deck_id=? WHERE id=? AND active_deck_id IS NULL').run(id,characterId);
  }
  createDeck(input: unknown): Library {
    const { characterId, name } = createDeckSchema.parse(input);
    if (!this.db.prepare('SELECT id FROM character_profiles WHERE id=? AND id NOT IN (SELECT profile_id FROM profile_trash)').get(characterId)) throw new UserInputError('캐릭터를 찾을 수 없습니다.');
    transaction(this.db, () => {
      const id = randomUUID();
      this.db.prepare('INSERT INTO decks(id,character_id,name) VALUES (?,?,?)').run(id, characterId, name);
      this.db.prepare('UPDATE character_profiles SET active_deck_id=? WHERE id=?').run(id, characterId);
      this.writeState({ ...this.getState(), activeCharacterId: characterId, viewScope: 'deck' });
    });
    return this.getLibrary();
  }
  selectDeck(input: unknown): Library {
    const { characterId, deckId } = selectDeckSchema.parse(input);
    if (!this.db.prepare('SELECT id FROM decks WHERE id=? AND character_id=? AND id NOT IN (SELECT deck_id FROM deck_trash) AND character_id NOT IN (SELECT profile_id FROM profile_trash)').get(deckId, characterId)) throw new UserInputError('이 캐릭터의 덱이 아닙니다.');
    transaction(this.db, () => this.db.prepare('UPDATE character_profiles SET active_deck_id=? WHERE id=?').run(deckId, characterId));
    return this.getLibrary();
  }
  setDeckCards(input: unknown): Library {
    const { deckId, cardIds, operation } = deckCardsSchema.parse(input);
    if (!this.db.prepare('SELECT id FROM decks WHERE id=? AND id NOT IN (SELECT deck_id FROM deck_trash) AND character_id NOT IN (SELECT profile_id FROM profile_trash)').get(deckId)) throw new UserInputError('덱을 찾을 수 없습니다.');
    if (new Set(cardIds).size !== cardIds.length) throw new UserInputError('덱에 같은 카드를 두 번 넣을 수 없습니다.');
    transaction(this.db, () => {
      if (operation === 'remove') {
        const remove = this.db.prepare('DELETE FROM deck_cards WHERE deck_id=? AND card_id=?');
        for (const id of cardIds) remove.run(deckId,id);
        return;
      }
      const existing = new Set((this.db.prepare('SELECT card_id FROM deck_cards WHERE deck_id=?').all(deckId) as { card_id: string }[]).map(row => row.card_id));
      // Preserve already-linked archived references while editing other deck cards.
      for (const id of cardIds) if (!existing.has(id)) this.getCard(id);
      if (operation === 'add') {
        const add = this.db.prepare('INSERT INTO deck_cards VALUES (?,?,(SELECT COALESCE(MAX(position),-1)+1 FROM deck_cards WHERE deck_id=?)) ON CONFLICT(deck_id,card_id) DO NOTHING');
        for (const id of cardIds) add.run(deckId,id,deckId);
        return;
      }
      this.db.prepare('DELETE FROM deck_cards WHERE deck_id=?').run(deckId);
      cardIds.forEach((id, position) => this.db.prepare('INSERT INTO deck_cards(deck_id,card_id,position) VALUES (?,?,?)').run(deckId, id, position));
    });
    return this.getLibrary();
  }
  getAsset(id: string): AssetRecord | undefined {
    return this.db.prepare('SELECT * FROM assets WHERE id=? AND NOT EXISTS(SELECT 1 FROM asset_cleanup WHERE asset_id=assets.id)').get(id) as unknown as AssetRecord | undefined;
  }
  /** v1.3 Phase 2: existing cards (trash included) whose image has these exact bytes, for the duplicate-image warning. */
  cardsWithImage(sha256: string, limit = 3): { name: string; trashed: boolean }[] {
    return (this.db.prepare(`SELECT c.name, EXISTS(SELECT 1 FROM card_trash t WHERE t.card_id = c.id) AS trashed FROM card_definitions c
      JOIN assets a ON a.id = c.image_asset_id WHERE a.sha256 = ? ORDER BY c.created_at, c.id LIMIT ?`).all(sha256, limit) as { name: string; trashed: number }[])
      .map(row => ({ name: row.name, trashed: !!row.trashed }));
  }
  /**
   * v1.3: queue images for deletion that a cancelled registration imported, but only while nothing uses them: no card
   * (active or in the trash), no card image history and no custom card back. Returns the queued ids.
   */
  queueUnusedImports(ids: readonly string[]): string[] {
    if (!ids.length) return [];
    return transaction(this.db, () => {
      const row = this.db.prepare("SELECT value_json FROM settings WHERE key='appearance'").get() as { value_json: string } | undefined;
      // Unreadable card-back settings: keep every image rather than risk deleting a card back.
      let backs = new Set<unknown>();
      if (row) {
        try {
          const value = JSON.parse(row.value_json) as { customBacks?: unknown };
          if (!value || typeof value !== 'object' || !Array.isArray(value.customBacks)) return [];
          backs = new Set(value.customBacks.map(back => (back as { assetId?: unknown } | null)?.assetId));
        } catch { return []; }
      }
      const used = this.db.prepare('SELECT 1 FROM card_definitions WHERE image_asset_id=? UNION ALL SELECT 1 FROM card_asset_history WHERE asset_id=? LIMIT 1');
      const queue = this.db.prepare('INSERT OR IGNORE INTO asset_cleanup(asset_id,queued_at) VALUES (?,?)');
      const now = new Date().toISOString(); const queued: string[] = [];
      for (const id of ids) {
        if (!this.getAsset(id) || backs.has(id) || used.get(id, id)) continue;
        queue.run(id, now); queued.push(id);
      }
      return queued;
    });
  }
  addAsset(asset: AssetRecord): void {
    transaction(this.db, () => this.db.prepare('INSERT INTO assets(id,relative_path,sha256,mime_type,width,height,original_name) VALUES (?,?,?,?,?,?,?)')
      .run(asset.id, asset.relative_path, asset.sha256, asset.mime_type, asset.width, asset.height, asset.original_name));
  }
}
