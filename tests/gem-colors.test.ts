import { describe, expect, it } from 'vitest';
import { gemColors } from '../src/universal/GemColors';

describe('H9-F crystal facets',()=>{
  it.each([
    ['#448BD5','#1ADBBB','#9FCEFF','#0034E9',16],
    ['#9D63C9','#EDB7E0','#D8ADF8','#4920A9',-16],
    ['#CF8D39','#A4CF1C','#FFD298','#BC3700',-16],
    ['#429D69','#8AC476','#A1E4BE','#0C7454',16],
    ['#BD4857','#DFB785','#F6A0AB','#8D083C',-16],
    ['#ACB2BA','#D4D8DD','#DADEE4','#606770',0],
  ])('matches the approved colors for %s',(base,upper,table,lower,shift)=>{
    const colors=gemColors(base);
    expect([colors.upper,colors.table,colors.lower]).toEqual([upper,table,lower].map(color=>color.toLowerCase()));
    expect(colors.d).toBeCloseTo(shift,8);
    expect(Math.abs(colors.upperY-colors.upperTarget)).toBeLessThan(.000001);
    expect(Math.abs(colors.lowerY-colors.lowerTarget)).toBeLessThan(.000001);
  });

  it('wraps red hues and keeps grayscale neutral while caching results',()=>{
    expect(Math.abs(gemColors('#ff0100').d-gemColors('#ff0001').d)).toBeLessThan(1);
    const gray=gemColors('#808080');
    expect(gray.d).toBe(0);
    for(const color of [gray.upper,gray.table,gray.lower]) expect(color).toMatch(/^#([a-f0-9]{2})\1\1$/);
    expect(gemColors('#FFFFFF')).toBe(gemColors('#ffffff'));
  });
});
