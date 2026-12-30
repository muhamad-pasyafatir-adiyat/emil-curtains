import * as THREE from "three"
import type { Corak } from "./tekstur"

/**
 * Bahan kain: MeshStandardMaterial dengan silang-pudar dua corak, cahaya jendela yang
 * tembus dari belakang, jalur bening untuk zebra, dan gelombang angin.
 */
export class BahanKain {
  readonly u = {
    uCorakA: { value: null as THREE.Texture | null }, uCorakB: { value: null as THREE.Texture | null },
    uSeratA: { value: null as THREE.Texture | null }, uSeratB: { value: null as THREE.Texture | null },
    uUlangA: { value: new THREE.Vector4(1, 1, 1, 1) }, uUlangB: { value: new THREE.Vector4(1, 1, 1, 1) },
    uKuat: { value: new THREE.Vector2(0.4, 0.4) }, uCampur: { value: 0 },
    uTembus: { value: 0 }, uJendela: { value: new THREE.Vector4(-1, 1, 0, 2) },
    uPita: { value: 0 }, uGeser: { value: 0 }, uWaktu: { value: 0 }, uAngin: { value: 0 }, uPuncak: { value: 2.6 },
  }
  readonly bahan: THREE.MeshStandardMaterial
  private a: Corak | null = null
  private b: Corak | null = null
  private kain = { lebar: 1, tinggi: 1 }

  constructor(serat: THREE.Texture, putih: THREE.Texture) {
    const { u } = this
    u.uCorakA.value = u.uCorakB.value = putih
    u.uSeratA.value = u.uSeratB.value = serat
    this.bahan = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.86, metalness: 0, normalMap: serat })
    this.bahan.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>
          varying vec2 vKain; varying vec3 vDunia; uniform float uWaktu, uAngin, uPuncak;`)
        .replace("#include <project_vertex>", `
          vKain = uv;
          vec4 titik = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            titik = instanceMatrix * titik;
          #endif
          vec4 dunia = modelMatrix * titik;
          float jatuh = clamp( ( uPuncak - dunia.y ) / 2.6, 0.0, 1.6 );
          transformed.z += uAngin * jatuh * jatuh * ( sin( uWaktu * 1.0472 + dunia.x * 1.7 ) * 0.014 + sin( uWaktu * 2.0944 + dunia.x * 3.1 ) * 0.005 );
          vDunia = dunia.xyz;
          #include <project_vertex>`)
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>
          varying vec2 vKain; varying vec3 vDunia;
          uniform sampler2D uCorakA, uCorakB, uSeratA, uSeratB; uniform vec4 uUlangA, uUlangB, uJendela;
          uniform vec2 uKuat; uniform float uCampur, uTembus, uPita, uGeser;`)
        .replace("#include <map_fragment>", `
          vec3 corak = mix( texture2D( uCorakA, vKain * uUlangA.xy ).rgb, texture2D( uCorakB, vKain * uUlangB.xy ).rgb, uCampur );
          float gelap = 1.0 - smoothstep( 0.1, 0.28, dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) );
          diffuseColor.rgb = mix( diffuseColor.rgb * corak, diffuseColor.rgb + ( 1.0 - corak ) * 0.16, gelap );
          if ( uPita > 0.0 ) {
            float padat = step( 0.5, fract( ( vKain.y + uGeser ) / uPita ) );
            diffuseColor.a *= mix( 0.34, 1.0, padat );
            diffuseColor.rgb = mix( mix( diffuseColor.rgb, vec3( 1.0 ), 0.45 ), diffuseColor.rgb, padat );
          }`)
        .replace("#include <normal_fragment_maps>", THREE.ShaderChunk.normal_fragment_maps
          .replace("vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;", `
            vec3 mapN = mix( ( texture2D( uSeratA, vKain * uUlangA.zw ).xyz * 2.0 - 1.0 ) * vec3( uKuat.xx, 1.0 ),
                             ( texture2D( uSeratB, vKain * uUlangB.zw ).xyz * 2.0 - 1.0 ) * vec3( uKuat.yy, 1.0 ), uCampur );`))
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          float diJendela = smoothstep( uJendela.x - 0.05, uJendela.x + 0.05, vDunia.x ) * ( 1.0 - smoothstep( uJendela.y - 0.05, uJendela.y + 0.05, vDunia.x ) )
                          * smoothstep( uJendela.z - 0.05, uJendela.z + 0.05, vDunia.y ) * ( 1.0 - smoothstep( uJendela.w - 0.05, uJendela.w + 0.05, vDunia.y ) );
          totalEmissiveRadiance += ( diffuseColor.rgb * 0.8 + 0.2 * uTembus ) * uTembus * diJendela;`)
    }
  }

  private ulang(c: Corak, v: THREE.Vector4) {
    const { lebar, tinggi } = this.kain
    if (c.mode === "lebar") v.set(6 / lebar, 1 / c.ulang_m, 0, 0)
    else if (c.mode === "tinggi") v.set(1 / c.ulang_m, 6 / tinggi, 0, 0)
    else if (c.mode === "penuh") v.set(1 / lebar, 1 / tinggi, 0, 0)
    else v.set(1 / c.ulang_m, 1 / c.ulang_m, 0, 0)
    if (c.ulangNormal_m) { v.z = v.w = 1 / c.ulangNormal_m } else { v.z = v.x; v.w = v.y }
  }

  private pasang() {
    if (this.a) { this.u.uCorakA.value = this.a.warna; this.u.uSeratA.value = this.a.normal; this.u.uKuat.value.x = this.a.kuatNormal; this.ulang(this.a, this.u.uUlangA.value) }
    if (this.b) { this.u.uCorakB.value = this.b.warna; this.u.uSeratB.value = this.b.normal; this.u.uKuat.value.y = this.b.kuatNormal; this.ulang(this.b, this.u.uUlangB.value) }
  }

  ukuran(lebar: number, tinggi: number) { this.kain = { lebar, tinggi }; this.pasang() }
  /** Menyiapkan corak berikutnya; gerakkan uCampur 0→1 lalu panggil `tukar`. */
  berikut(c: Corak) { if (!this.a) { this.a = c } this.b = c; this.pasang() }
  tukar() { this.a = this.b; this.pasang(); this.u.uCampur.value = 0 }
  buang() { this.bahan.dispose() }
}
