/**
 * 게임 전체의 창·버튼 모양: 사냥터 게시판과 같은 금속판 (어두운 판 / 금색 판 / 붉은 판).
 * 창은 game-overlay·game-page·data-metal 안에 있으면 자동으로 적용된다.
 */
import { getArenaPropUrl } from '../../services/cityAssetManifest';

export const installMetalSkin = () => {
  if (document.getElementById('metal-skin')) return;
  const plate = (name: string) => `url("${new URL(getArenaPropUrl(`ui_plate_${name}`), document.baseURI).href}")`;

  const scope = ':is(.game-overlay,.game-page,.metal-panel,[data-metal])';
  // 처음부터 바탕색이 있는 버튼만 판을 씌운다 (hover: 전용 색, 그림 칸, 둥근 버튼, 겹쳐 놓은 버튼은 제외)
  const button = `${scope} button:is([class^="bg-"],[class*=" bg-"]):not([class*=" bg-transparent"]):not(.bg3m):not(.bg3-cell):not(.rounded-full):not(.absolute):not(.fixed):not(:has(img,canvas,video))`;
  // 옅게 칠한 색(/10, /20, /30)은 강조 바탕일 뿐이라 판 색을 바꾸지 않는다
  const faint = (c: string) => ['/1', '/2', '/3'].map(o => `:not([class*=" ${c}${o}"])`).join('');
  const tint = (color: string, levels: number[]) =>
    `:is(${levels.flatMap(n => ['bg', 'from'].map(k => `[class^="${k}-${color}-${n}"]${faint(`${k}-${color}-${n}00`)},[class*=" ${k}-${color}-${n}"]${faint(`${k}-${color}-${n}00`)}`)).join(',')})`;
  const gold = `:is(${['amber', 'yellow', 'orange'].map(c => tint(c, [2, 3, 4, 5, 6])).join(',')},[data-on="true"])`;
  const red = `:is(${['red', 'rose'].map(c => tint(c, [5, 6, 7])).join(',')})`;
  const panel = `border-style:solid!important;border-width:14px!important;border-image:${plate('dark')} 34 fill / 14px stretch!important;border-radius:0!important;background:none!important;box-shadow:0 14px 34px rgba(0,0,0,.7)!important;`;

  const style = document.createElement('style');
  style.id = 'metal-skin';
  style.textContent = `
.metal-panel,.game-overlay.game-overlay > div:not([class*="inset-0"]){${panel}}
${button}{border-style:solid!important;border-width:6px!important;border-image:${plate('dark')} 34 fill / 6px stretch!important;background:none!important;border-radius:0!important;box-shadow:none!important;}
${button}${gold}{border-image-source:${plate('gold')}!important;color:#1c1203!important;text-shadow:0 1px 0 rgba(255,240,190,.55)!important;}
${button}${gold} *{color:inherit!important;}
${button}${red}{border-image-source:${plate('red')}!important;color:#ffe4e6!important;}
${button}:hover:not(:disabled){filter:brightness(1.25);}
${scope} :is(h2,h3):not(.bg3-title){color:#f3c969!important;text-shadow:0 1px 2px #000;}
@media (max-width:640px){.metal-panel,.game-overlay.game-overlay > div:not([class*="inset-0"]){border-width:9px!important;border-image-width:9px!important;}}
`;
  document.head.appendChild(style);
};
