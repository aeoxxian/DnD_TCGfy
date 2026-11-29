import goldCoin from '../assets/universal-board/prop-coin-gold.png';
import silverCoin from '../assets/universal-board/prop-coin-silver.png';
import book from '../assets/universal-board/prop-book-tight.png';
import die from '../assets/universal-board/prop-d20-tight.png';
import quill from '../assets/universal-board/prop-quill-tight.png';
import letter from '../assets/universal-board/prop-letter-tight.png';

export function UniversalBoardMark() {
  return <svg className="universal-brand-mark" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" strokeWidth="1.6"/>
    <circle cx="24" cy="24" r="13" fill="none" stroke="currentColor" strokeOpacity=".45"/>
    <path d="M24 2 28 19 46 24 28 28 24 46 19 28 2 24 19 19Z" fill="currentColor"/>
    <path d="M24 2V24H46M24 46V24H2" fill="none" stroke="#5e3d20" strokeWidth="1.3"/>
    <circle cx="24" cy="24" r="3" fill="#eed3a0"/>
  </svg>;
}

export function UniversalBoardDecorations() {
  return <div className="universal-decorations" aria-hidden="true">
    <span className="universal-rail universal-rail-top"/><span className="universal-rail universal-rail-bottom"/>
    <span className="universal-rail universal-rail-left"/><span className="universal-rail universal-rail-right"/>
    <span className="universal-outer-corners"/>
    <span className="universal-coins"><img src={silverCoin} alt="" draggable={false}/><img src={goldCoin} alt="" draggable={false}/></span>
    <img className="universal-book" src={book} alt="" draggable={false}/>
    <img className="universal-die" src={die} alt="" draggable={false}/>
    <img className="universal-quill" src={quill} alt="" draggable={false}/>
    <img className="universal-letter" src={letter} alt="" draggable={false}/>
  </div>;
}
