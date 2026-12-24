// Biliary tree drawing, shared by the phone and the projector. Schematic, not to scale.
const TREE_BOX = [400, 480];
const treeSVG = (extra = '') => `<svg viewBox="0 0 400 480" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schematic biliary tree" style="display:block;width:100%;height:100%">
<path d="M22 150C20 70 90 28 180 30c90 0 170 16 196 52 8 30-40 62-98 76-40 10-52 40-96 52C110 226 26 236 22 150Z" fill="#7c3530"/>
<path d="M22 150C20 70 90 28 180 30c90 0 170 16 196 52" fill="none" stroke="#a9554c" stroke-width="3"/>
<path d="M262 322c44-16 92-22 122-8 10 16-14 34-52 40-34 8-64 20-84 14Z" fill="#c99a63"/>
<path d="M150 312c40-14 62 4 58 34-4 34-6 60 24 72 28 10 60 4 92-2" fill="none" stroke="#b8705f" stroke-width="40" stroke-linecap="round"/>
<path d="M150 312c40-14 62 4 58 34-4 34-6 60 24 72 28 10 60 4 92-2" fill="none" stroke="#d99682" stroke-width="22" stroke-linecap="round"/>
<g fill="none" stroke="#b7c43c" stroke-linecap="round" stroke-linejoin="round">
<path stroke-width="7" d="M70 118 118 128 M92 78 128 112 M330 92 288 108 M290 66 262 106 M150 74 150 122"/>
<path stroke-width="12" d="M118 128C160 140 196 158 214 188M288 108C256 120 226 150 214 188"/>
<path stroke-width="17" d="M214 188C218 210 220 226 220 246"/>
<path stroke-width="9" d="M150 238c18-18 26 12 42 2 10-6 16 4 28 8"/>
<path stroke-width="21" d="M220 246C222 290 232 330 226 372"/></g>
<path d="M156 232c-16-14-46-6-66 24-20 32-14 62 8 66 28 4 46-32 56-56 6-14 12-24 2-34Z" fill="#93a52c" stroke="#b7c43c" stroke-width="4"/>
<g font-family="system-ui,sans-serif" font-size="14" font-weight="600" fill="#fff"><text x="44" y="190">Liver</text><text x="14" y="352" font-size="14">Gallbladder</text><text x="292" y="462" font-size="14">Duodenum</text><text x="300" y="342" font-size="13" fill="#3a2408">Pancreas</text></g>${extra}</svg>`;
