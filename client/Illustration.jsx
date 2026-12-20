import { useId } from 'react';

// Small product drawings shared by the inventory, loan rows and item details.
export function Illustration({ kind }) {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  const paint = name => 'url(#' + id + name + ')';
  const shell = paint('shell');
  const metal = paint('metal');
  const glass = paint('glass');
  const dark = '#191b26';
  const lens = <g>
    <circle r="43" fill={dark} stroke="#10121b" strokeWidth="2"/>
    <circle r="40" fill="none" stroke="#666775" strokeWidth="3" strokeDasharray="1 2"/>
    <circle r="36" fill={shell} stroke="#11101b" strokeWidth="2"/>
    <circle r="30" fill={glass} stroke="#090b16" strokeWidth="5"/>
    <circle r="22" fill="none" stroke="#b4a5e4" opacity=".32"/>
    <circle r="14" fill="#090c17" opacity=".85"/>
    <path d="M-21-4Q-12-27 10-19Q-4-15-7-6Z" fill="white" opacity=".44"/>
    <circle cx="11" cy="12" r="4" fill="#87efe4" opacity=".6"/>
  </g>;
  const art = {
    Camera: <g transform="rotate(-7 120 82)">
      <rect x="51" y="34" width="34" height="16" rx="4" fill={shell}/>
      <path d="M54 37h27" stroke="#c0c1ca" strokeWidth="3" strokeDasharray="1 2"/>
      <rect x="164" y="34" width="25" height="16" rx="4" fill={shell}/>
      <path d="M39 62q0-17 14-17h36l11-18h39l11 18h36q14 0 14 15v55q0 11-11 11H49q-10 0-10-11Z" fill={metal} stroke="#252634" strokeWidth="2"/>
      <path d="M40 65h159v50q0 10-11 10H50q-10 0-10-10Z" fill={shell}/>
      <rect x="41" y="56" width="34" height="67" rx="9" fill={shell} stroke="#191921"/>
      <rect x="102" y="32" width="34" height="12" rx="3" fill={dark}/>
      <circle cx="80" cy="56" r="5" fill="#ed7043" stroke={dark}/>
      <rect x="161" y="51" width="23" height="8" rx="3" fill={dark}/>
      <path d="M167 55h10" stroke="#eeeefa" strokeWidth="3"/>
      <circle cx="130" cy="88" r="47" fill="#10101a" opacity=".55"/>
      <g transform="translate(124 88)">{lens}</g>
    </g>,
    Lens: <g transform="rotate(22 120 80)">
      <rect x="80" y="92" width="80" height="48" rx="9" fill={shell}/>
      <rect x="68" y="41" width="104" height="83" rx="10" fill={shell}/>
      <path d="M69 64h102M69 104h102M80 130h80" stroke="#0a0b10" strokeWidth="3"/>
      <path d="M69 73h102M72 114h96" stroke="#bbc1cd" strokeWidth="12" strokeDasharray="1 3" opacity=".5"/>
      <path d="M69 60h102" stroke="#f66445" strokeWidth="4"/>
      <rect x="97" y="85" width="46" height="14" rx="3" fill={dark}/>
      <path d="M103 92h34" stroke="#c8c4b9" strokeWidth="5" strokeDasharray="1 4"/>
      <g transform="translate(120 43) scale(1.22 .52)">{lens}</g>
    </g>,
    Audio: <g transform="rotate(-12 120 80)">
      <path d="M65 100V79C65 4 175 4 175 79V100" fill="none" stroke={dark} strokeWidth="15"/>
      <path d="M62 82V73C62 0 178 0 178 73V82" fill="none" stroke="#62616b" strokeWidth="4"/>
      {[-1, 1].map(side => <g key={side} transform={'translate(120 0) scale(' + side + ' 1) rotate(-13 52 102)'}>
        <rect x="49" y="65" width="13" height="53" rx="5" fill={metal}/>
        <rect x="39" y="80" width="34" height="51" rx="16" fill={shell}/>
        <rect x="24" y="73" width="27" height="66" rx="13" fill={shell} stroke="#101019" strokeWidth="2"/>
        <path d="M56 89v30" stroke="#8e929e" strokeWidth="2"/>
      </g>)}
    </g>,
    Lighting: <g>
      <path d="M120 63v61l-32 15m32-15 32 15m-32-15v19" stroke={dark} strokeWidth="6" strokeLinecap="round"/>
      <g transform="rotate(-12 120 74)">
        <path d="M96 18h49l35 32v44l-35 23H96L60 94V50Z" fill={shell} stroke={dark} strokeWidth="3"/>
        <path d="M102 21h42l32 30v40l-32 22h-42L72 92V51Z" fill="#fffced" stroke={dark} strokeWidth="3"/>
        <path d="M123 70l21-49 32 30-53 19 21 43H102Z" fill="#f6eedb"/>
        <path d="M72 51l51 19-51 22Z" fill="#fff"/>
      </g>
    </g>,
    Support: <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M120 40v93m0-74-54 75m54-75 54 75M125 39l57 21" fill="none" stroke={dark} strokeWidth="8"/>
      <path d="M78 117l28-39m56 39-28-39m-14 0v39" stroke="#a6afbb" strokeWidth="4"/>
      <rect x="100" y="24" width="40" height="14" rx="4" fill={shell}/>
      <rect x="107" y="35" width="26" height="36" rx="6" fill={shell}/>
      <path d="M108 47h24" stroke="#e46537" strokeWidth="4"/>
      <circle cx="120" cy="60" r="5" fill={metal}/>
    </g>,
    Other: <g transform="rotate(6 120 80)">
      <rect x="96" y="28" width="48" height="34" rx="9" stroke={dark} strokeWidth="9" fill="none"/>
      <rect x="44" y="47" width="152" height="78" rx="12" fill={shell} stroke={dark} strokeWidth="3"/>
      <rect x="56" y="57" width="128" height="54" rx="6" fill="#343743" stroke="#666975"/>
      <path d="M70 48v76m100-76v76" stroke={dark} strokeWidth="12"/>
      <rect x="103" y="75" width="34" height="18" rx="3" fill={metal}/>
    </g>,
  };
  return <svg className="drawing" viewBox="0 0 240 160" aria-hidden="true">
    <defs>
      <linearGradient id={id + 'shell'}>
        <stop stopColor="#171722"/><stop offset=".24" stopColor="#545660"/>
        <stop offset=".65" stopColor="#262632"/><stop offset=".91" stopColor="#11121d"/><stop offset="1" stopColor="#383843"/>
      </linearGradient>
      <linearGradient id={id + 'metal'} x2=".95" y2=".3">
        <stop stopColor="#777c8c"/><stop offset=".25" stopColor="#edeef4"/>
        <stop offset=".6" stopColor="#8a8d98"/><stop offset="1" stopColor="#d9dee9"/>
      </linearGradient>
      <radialGradient id={id + 'glass'} cx=".72" cy=".8" r=".8">
        <stop stopColor="#59a7b0"/><stop offset=".45" stopColor="#302557"/>
        <stop offset=".75" stopColor="#111426"/><stop offset="1" stopColor="#828ab4"/>
      </radialGradient>
      <radialGradient id={id + 'shade'}><stop stopColor="#221c35" stopOpacity=".23"/><stop offset="1" stopColor="#221c35" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx="122" cy="140" rx="94" ry="11" fill={paint('shade')}/>
    {art[kind] ?? art.Other}
  </svg>;
}
