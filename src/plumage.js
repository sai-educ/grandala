// The orthographic camera and the sky light are both in world space.
// Use local feather coordinates so head turns and wing beats carry the
// detail with them. Mipmaps average the fine barbs at flock distance.
export const plumageGLSL = `
uniform sampler2D feathers;
varying vec3 shaft;
varying float vaneWidth;
const vec3 skyLight=vec3(-.406,.806,.431);

vec3 contours(float id,vec3 p,float center,float variation){
  vec2 uv;
  if(id==0.){
    // Wrap around the loft. Five full repeats meet at the breast.
    float angle=atan(p.z,p.y-center);
    float head=max(0.,p.x-21.);
    uv=vec2(angle*.79577472,(-p.x-.032*head*head+.16*p.y)/39.);
  }else{
    // Broad, longer shoulder feathers sweep back over the folded wing.
    uv=vec2((p.y+.12*p.x-.32*abs(p.z))/31.,(-p.x+.17*p.y)/65.);
  }
  uv+=vec2(.024*sin(uv.y*12.+uv.x*6.283),.019*sin(uv.x*12.566+uv.y*7.));
  uv+=variation*vec2(2.37,4.53);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  if(id==0.){
    // Differentiate across the atan seam without selecting the coarsest mip.
    dx.x-=5.*round(dx.x/5.);
    dy.x-=5.*round(dy.x/5.);
  }
  return textureGrad(feathers,uv,dx*.68,dy*.68).rgb;
}

// Each long feather carries a signed edge-to-edge coordinate. Soften the
// shaft and diagonal barb bands when their spacing drops below a pixel.
float vaneDetail(float along,float width){
  float w=abs(width);
  float blur=min(.9,fwidth(width));
  float ridge=1.-smoothstep(.008,.065+blur,w);
  float phase=along*286.-w*13.-w*w*5.+.8*sin(along*18.+width*3.);
  float barbs=sin(phase+.53*sin(phase*.29))*(1.-smoothstep(1.,3.14,fwidth(phase)));
  float hem=smoothstep(.76-blur*.3,.99,w);
  return 1.10-.18*w*w-.24*hem+.62*ridge*(1.-blur)+.17*barbs;
}

vec3 structuralBlue(vec3 n,vec3 viewDir,vec3 field,float glow){
  // A tilted vane catches a narrow band of skylight along the feather.
  vec3 across=cross(shaft,n);
  vec3 normal=normalize(n+across*(field.r-.47)*.92);
  vec3 halfDir=normalize(skyLight+viewDir);
  float incidence=max(0.,dot(normal,skyLight));
  float sheen=pow(max(0.,dot(normal,halfDir)),6.);
  float grazing=1.-clamp(dot(normal,viewDir),0.,1.);
  vec3 hue=mix(vec3(.052,.048,.207),vec3(.0,.203,.36),smoothstep(.0,.37,grazing));
  float flash=sheen*sheen*sheen;
  // On an HDR screen the brightest vanes carry on past white.
  vec3 spark=vec3(.015,.043,.058)+vec3(.02,.08,.50)*glow;
  return (hue*(.075+.925*sheen)+spark*flash)
    *(.25+.75*incidence)*(.04+1.62*field.g);
}
`
