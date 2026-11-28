p=r"C:\Users\fede2\Desktop\Transporte Tarres\index.html"
lines=open(p,encoding="utf-8").read().split("\n")
# find svg start and end
si=None; ei=None
for i,l in enumerate(lines):
    if '<svg viewBox="0 0 640 640"' in l: si=i
    if si is not None and '</svg>' in l: ei=i; break
print("si",si,"ei",ei)
# build new svg as list of lines
new=[
'         <svg viewBox="0 0 640 640" role="img" aria-label="Provincia de Buenos Aires: Buenos Aires, Tandil y Mar del Plata">',
'           <defs>',
'             <linearGradient id="provGrad" x1="120" y1="120" x2="520" y2="560" gradientUnits="userSpaceOnUse">',
'               <stop offset="0" stop-color="#ff4b52"/>',
'               <stop offset="1" stop-color="#b3121a"/>',
'             </linearGradient>',
'             <radialGradient id="provGlow" cx=".5" cy=".5" r=".5">',
'               <stop offset="0" stop-color="#d51f26" stop-opacity=".22"/>',
'               <stop offset="1" stop-color="#d51f26" stop-opacity="0"/>',
'             </radialGradient>',
'           </defs>',
'           <g class="map-grid">',
'             <path d="M80 0v640M160 0v640M240 0v640M320 0v640M400 0v640M480 0v640M560 0v640"/>',
'             <path d="M0 80h640M0 160h640M0 240h640M0 320h640M0 400h640M0 480h640M0 560h640"/>',
'           </g>',
'           <circle cx="320" cy="320" r="290" fill="url(#provGlow)"/>',
'           <path class="prov-outline" d="M92 138 C 150 118, 260 112, 360 116 C 470 120, 560 128, 572 150 C 588 180, 592 260, 586 340 C 580 420, 572 500, 556 552 C 520 572, 420 576, 300 572 C 190 568, 120 562, 96 540 C 84 500, 80 420, 82 340 C 84 260, 86 180, 92 138 Z" fill="rgba(213,31,38,.06)" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/>',
'           <path class="map-route map-route--glow" d="M138 172 L326 332 L498 506" fill="none" stroke="#ff4b52" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>',
'           <path class="map-route" d="M138 172 L326 332 L498 506" fill="none" stroke="url(#provGrad)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
'           <g class="map-point">',
'             <circle cx="138" cy="172" r="16" class="map-point__halo"/>',
'             <circle cx="138" cy="172" r="6" class="map-point__dot"/>',
'             <text x="162" y="166" class="map-label">BUENOS AIRES</text>',
'           </g>',
'           <g class="map-point">',
'             <circle cx="326" cy="332" r="16" class="map-point__halo"/>',
'             <circle cx="326" cy="332" r="6" class="map-point__dot"/>',
'             <text x="350" y="326" class="map-label">TANDIL</text>',
'           </g>',
'           <g class="map-point">',
'             <circle cx="498" cy="506" r="16" class="map-point__halo"/>',
'             <circle cx="498" cy="506" r="6" class="map-point__dot"/>',
'             <text x="404" y="552" class="map-label">MAR DEL PLATA</text>',
'           </g>',
'           <text x="36" y="610" class="map-note">SERVICIO DIARIO · DESDE 1979</text>',
'         </svg>',
]
out=lines[:si]+new+lines[ei+1:]
open(p,"w",encoding="utf-8").write("\n".join(out))
print("done")
