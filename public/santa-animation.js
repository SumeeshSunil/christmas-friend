// Articulated SVG characters: each joint can move independently of the journey.
function santaFigure(id) {
  return `<defs>
    <linearGradient id="${id}-coat" x1="0" x2="1"><stop stop-color="#8f302e"/><stop offset=".45" stop-color="#d45b48"/><stop offset="1" stop-color="#aa3935"/></linearGradient>
    <linearGradient id="${id}-fur" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="#fffdf0"/><stop offset="1" stop-color="#d9d7bd"/></linearGradient>
    <radialGradient id="${id}-skin" cx=".45" cy=".3" r=".8"><stop stop-color="#ffdbad"/><stop offset="1" stop-color="#df976e"/></radialGradient>
    <linearGradient id="${id}-boot"><stop stop-color="#243838"/><stop offset="1" stop-color="#152527"/></linearGradient>
  </defs>
  <g class="santa-body-rig">
    <g class="santa-leg santa-leg-left"><path d="M83 261h37l-2 42H84Z" fill="#ac3833"/><path d="M82 296h38v13H81Z" fill="url(#${id}-fur)"/><path d="M83 307h35v15H64q-7-4 1-10l18-4Z" fill="url(#${id}-boot)"/><path d="M66 321h53" stroke="#b9a474" stroke-width="3" stroke-linecap="round"/></g>
    <g class="santa-leg santa-leg-right"><path d="M132 262h36l3 41h-38Z" fill="#b74137"/><path d="M132 296h40v13h-40Z" fill="url(#${id}-fur)"/><path d="M135 308h36l19 7q6 4 0 9h-55Z" fill="url(#${id}-boot)"/><path d="M136 323h52" stroke="#b9a474" stroke-width="3" stroke-linecap="round"/></g>
    <g class="santa-arm-left"><path d="M79 150q-36 2-43 43l20 11q8-26 36-28Z" fill="url(#${id}-coat)"/><path d="m35 187 24 10-5 13-25-11Z" fill="url(#${id}-fur)"/><path d="M34 201q-17 11-7 26 12 11 22-1l5-17Z" fill="#74503a"/><path d="M36 210q-10 2-8 10" fill="none" stroke="#9b7050" stroke-width="3" stroke-linecap="round"/></g>
    <path d="M79 145q43-20 84 4 26 25 28 102-58 38-128 0 0-69 16-106Z" fill="url(#${id}-coat)"/>
    <path d="M122 165v103" stroke="#f5efda" stroke-width="16"/><path d="M70 245q56 22 115 0l3 23q-64 28-125-1Z" fill="url(#${id}-fur)"/>
    <path d="M67 216q60 14 120-1l2 22q-60 12-122 0Z" fill="#34413a"/>
    <rect x="115" y="216" width="32" height="26" rx="5" fill="#e3bd6c" stroke="#f4d88c" stroke-width="2"/><rect x="122" y="222" width="18" height="14" rx="1.5" fill="#37483c"/><path d="M130 228h15" stroke="#e6c174" stroke-width="3"/>
    <path d="M78 178q-9 11-10 28" fill="none" stroke="#f3966c" stroke-width="3" opacity=".35" stroke-linecap="round"/>
    <g class="santa-head-rig">
      <g class="santa-hat-tip"><path d="M150 43Q205 9 208 71q-16-22-39-11Z" fill="#b74439"/><path d="M184 43q18 0 22 21" fill="none" stroke="#dc6b50" stroke-width="4"/><circle cx="208" cy="73" r="14" fill="url(#${id}-fur)"/><circle cx="204" cy="68" r="4" fill="#fffdf3"/></g>
      <path d="M71 64Q81 4 126 12q33 1 50 47l-9 12Z" fill="url(#${id}-coat)"/><path d="M87 45q9-23 26-24" stroke="#e17959" stroke-width="4" fill="none" stroke-linecap="round"/>
      <ellipse cx="72" cy="100" rx="13" ry="17" fill="#edb084"/><ellipse cx="172" cy="101" rx="13" ry="17" fill="#edb084"/>
      <path d="M77 65q45-23 88 0 16 20 8 56-17 28-51 27-36-1-49-29-7-29 4-54Z" fill="url(#${id}-skin)"/>
      <path d="M72 61q48-22 101 0l1 19q-52-19-102 1Z" fill="url(#${id}-fur)"/><path d="M80 65q43-13 85 0" fill="none" stroke="#fffdf1" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="91" cy="114" rx="14" ry="9" fill="#dc826c" opacity=".55"/><ellipse cx="157" cy="114" rx="14" ry="9" fill="#dc826c" opacity=".55"/>
      <path d="M87 94q10-8 21-3M138 91q10-5 19 3" fill="none" stroke="#fffbea" stroke-width="7" stroke-linecap="round"/>
      <g class="santa-eyes"><ellipse cx="101" cy="104" rx="4" ry="5.5" fill="#354940"/><ellipse cx="146" cy="104" rx="4" ry="5.5" fill="#354940"/><circle cx="102" cy="102" r="1.5" fill="#fff8da"/><circle cx="147" cy="102" r="1.5" fill="#fff8da"/></g>
      <g fill="none" stroke="#b89453" stroke-width="2"><ellipse cx="100" cy="105" rx="17" ry="13"/><ellipse cx="147" cy="105" rx="17" ry="13"/><path d="M117 105q7-5 13 0M82 102l-9-3M164 102l9-3"/></g>
      <g class="santa-beard"><path d="M76 112q6 20 22 15l27 9 28-10q15 1 22-16 13 31-3 54l-15 8-9 16-16-3-13 12-13-14-16 2-7-17q-22-9-21-31Z" fill="url(#${id}-fur)"/><path d="M81 136q3 20 16 24M164 138q-4 19-16 25M107 165l13 17M139 167l-7 13" stroke="#c8cbb5" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/></g>
      <g class="santa-smile"><path d="M109 131q14 16 29 0-5 24-16 23-10-1-13-23Z" fill="#864537"/><path d="M113 133q10 6 21 0" stroke="#fff8e0" stroke-width="4" stroke-linecap="round"/><path d="M119 148q5-3 9 0" stroke="#cb7962" stroke-width="4" stroke-linecap="round"/></g>
      <path d="M124 119q-15-2-26 5-7 4-13-1 5 18 21 14 13-2 18-9 7 10 21 10 14-1 18-15-7 7-14 2-10-7-25-6Z" fill="#fff8e4"/>
      <ellipse cx="124" cy="117" rx="12" ry="10" fill="#df9778"/><ellipse cx="120" cy="114" rx="4" ry="2" fill="#f9c29a"/>
    </g>
    <g class="santa-arm-right"><path d="M164 153q20 0 35-19l16 16q-14 32-42 36Z" fill="url(#${id}-coat)"/><path d="m194 132 23 11-7 17-22-12Z" fill="url(#${id}-fur)"/><path d="M210 139q1-13 11-17 7-2 6 6 13-2 13 9-4 18-23 12Z" fill="#765239"/><path d="m220 137 10-3" fill="none" stroke="#a47d52" stroke-width="2" stroke-linecap="round"/></g>
  </g>`;
}

export function animatedSanta(id = 'courier') {
  return `<svg class="animated-santa" viewBox="0 0 250 335" role="img" aria-label="Santa smiles, waves, and reaches out with your Christmas letter" xmlns="http://www.w3.org/2000/svg">${santaFigure(id)}</svg>`;
}

export function animatedSleigh() {
  return `<svg class="animated-sleigh" viewBox="0 0 640 300" role="img" aria-label="Santa flying in a red and gold sleigh pulled by a galloping reindeer" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="sleigh-red" x1="0" x2=".8" y2="1"><stop stop-color="#e37553"/><stop offset=".5" stop-color="#b84336"/><stop offset="1" stop-color="#7d292b"/></linearGradient><linearGradient id="sleigh-gold" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#ffdfa0"/><stop offset="1" stop-color="#b98b42"/></linearGradient><linearGradient id="deer-coat"><stop stop-color="#9d7044"/><stop offset=".5" stop-color="#c69861"/><stop offset="1" stop-color="#a36e41"/></linearGradient></defs>
    <g class="reins" fill="none" stroke="#d0b472" stroke-width="2"><path d="M98 153q105 40 241-25M101 159q118 58 245-21"/><path d="M103 169q114 71 240-28" opacity=".65"/></g>
    <g class="reindeer-rig" transform="translate(20 100)">
      <g class="deer-leg deer-leg-back-far"><path d="M150 82 163 111l-8 39" fill="none" stroke="#845c39" stroke-width="12" stroke-linecap="round"/><path d="m148 145 12 3-2 8-17-1Z" fill="#384337"/></g>
      <g class="deer-leg deer-leg-front-far"><path d="m79 81-12 32 13 34" fill="none" stroke="#8d633e" stroke-width="11" stroke-linecap="round"/><path d="m76 142 12 3-1 8-18-2Z" fill="#384337"/></g>
      <ellipse cx="116" cy="76" rx="54" ry="31" fill="url(#deer-coat)"/><path d="M80 82q27 27 61 9" fill="none" stroke="#debd85" stroke-width="11" stroke-linecap="round"/>
      <g class="deer-tail"><path d="M163 68q17-26 27-10-2 13-21 19Z" fill="#c49963"/><path d="M184 57q-2 12-16 17" fill="none" stroke="#f3ddad" stroke-width="5" stroke-linecap="round"/></g>
      <g class="deer-leg deer-leg-back"><path d="m143 87-7 29 20 30" fill="none" stroke="#b5844f" stroke-width="13" stroke-linecap="round"/><path d="m150 142 12-3 4 10-18 3Z" fill="#344034"/></g>
      <g class="deer-leg deer-leg-front"><path d="m76 84 2 30-23 27" fill="none" stroke="#c29358" stroke-width="13" stroke-linecap="round"/><path d="m51 135 13 6-5 9-18-6Z" fill="#344034"/></g>
      <g class="deer-head-rig"><path d="M82 80Q69 39 48 26L34 44q19 18 24 46Z" fill="url(#deer-coat)"/><path d="M61 54q0 20 11 32" fill="none" stroke="#f0d5a0" stroke-width="11"/>
        <g class="deer-antlers" fill="none" stroke="#d8bd8d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M36 20 41-6 26-19M40 1l14-16M37 8 22-2M26-19l3-12M26-19 15-23M54-15l-1-12M49 22 64-2 77-10M63 0l-1-15M69-5l14 3"/></g>
        <path d="M49 27q15-24 28-10-9 17-26 17" fill="#b5834e"/><path d="m58 26 10-7" stroke="#e4c38c" stroke-width="4" stroke-linecap="round"/>
        <path d="M48 16Q23 6 10 22L-4 31q-9 12 5 19 26 10 50-11Z" fill="url(#deer-coat)"/><path d="M-2 37q13 0 21 12" stroke="#e5c48f" stroke-width="10" stroke-linecap="round"/><circle class="deer-nose" cx="-2" cy="34" r="9" fill="#dd5946"/><circle cx="-5" cy="31" r="2.5" fill="#ffb58d"/>
        <g class="deer-eyes"><ellipse cx="32" cy="26" rx="3.5" ry="5" fill="#2d4439"/><circle cx="31" cy="24" r="1.1" fill="#fff1ce"/></g><path d="M24 18q6-4 12-1" fill="none" stroke="#674f34" stroke-width="2" stroke-linecap="round"/><path d="M13 46q9 1 14-4" fill="none" stroke="#755436" stroke-width="2" stroke-linecap="round"/>
        <path d="m50 53 18-6 5 12-18 8Z" fill="#984138"/><g class="deer-bell"><circle cx="62" cy="68" r="7" fill="url(#sleigh-gold)"/><path d="M59 70h6M62 73v-3" stroke="#9b7039" stroke-width="1.5"/></g>
      </g>
      <path d="m85 49 12 55M147 51l-9 55M81 72q37 20 75 0" stroke="#9b4837" stroke-width="5" fill="none"/><circle cx="93" cy="81" r="5" fill="#e8c77c"/>
    </g>
    <g class="sleigh-presents"><path d="M452 142q-33-65 4-82 23-12 60 22 33 13 26 69Z" fill="#617247"/><path d="m464 64 9-15 22 3-2 19" fill="#7d8450"/><path d="M463 72q18 7 34 4" stroke="#b8a263" stroke-width="4" fill="none"/>
      <rect x="490" y="95" width="58" height="65" rx="4" fill="#e6d1a0"/><path d="M513 95h12v65M490 116h58" stroke="#a74438" stroke-width="8"/><path d="M520 96q-38-21-22-27 19-3 22 27 0-29 17-26 16 6-17 26" fill="none" stroke="#c18e47" stroke-width="6"/>
      <rect x="541" y="121" width="36" height="43" rx="3" fill="#738566"/><path d="M558 121v43M541 139h36" stroke="#e4c37a" stroke-width="5"/>
    </g>
    <g class="sleigh-santa"><svg x="296" y="-8" width="174" height="233" viewBox="0 0 250 335">${santaFigure('pilot')}</svg></g>
    <g class="sleigh-chassis"><path d="M266 138q38 8 56 49h207q27-3 39-35 2-12 20-20-8 31-1 59-10 31-52 35H338q-43-2-49-35-3-22-23-53Z" fill="url(#sleigh-red)" stroke="#e5bb6c" stroke-width="3"/>
      <path d="M288 173q37 13 57 36h181q26 0 43-21" fill="none" stroke="#efb879" stroke-width="2" opacity=".65"/><path d="M341 189h185" stroke="#f6d793" stroke-width="5" stroke-linecap="round"/>
      <path d="M357 224v28M516 224l5 27" stroke="#bfa16b" stroke-width="7"/><path d="M263 230q-16 30 19 30h279q38-3 37-26-2-19-22-11-8 6 1 12" fill="none" stroke="url(#sleigh-gold)" stroke-width="9" stroke-linecap="round"/>
      <path d="M371 202q28 5 37 21-6-18 6-18 12 4-4 17 22-13 35-6" fill="none" stroke="#e6b96c" stroke-width="2.5" stroke-linecap="round"/><path d="m473 202 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z" fill="#e6bd74"/>
    </g>
  </svg>`;
}
