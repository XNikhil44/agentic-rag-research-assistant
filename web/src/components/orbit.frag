// Orthographic camera. World distances are in viewport heights.
uniform vec2 resolution;
uniform vec2 aim;
uniform sampler2D field;
uniform float time;
uniform float energy;
uniform float phase;

float noise(vec2 p) {
  return texture2D(field, p/512.).r;
}
float cloud(vec2 p) {
  float a = .51, value = 0.;
  for (int i=0; i<7; i++) {
    value += noise(p)*a;
    p = mat2(1.61, 1.25, -1.25, 1.61)*p + 1.7;
    a *= .5;
  }
  return value;
}
float hash(vec2 p) {
  vec3 h = fract(p.xyx*vec3(.1031,.103,.0973));
  h += dot(h,h.yzx + 33.33);
  return fract((h.x+h.y)*h.z);
}
float stars(vec2 p, float density) {
  vec2 cell = floor(p*density);
  float n = hash(cell);
  vec2 d = (fract(p*density)-.15-.7*vec2(hash(cell+11.), hash(cell+23.))) / density;
  float r = length(d);
  float size = .0004 + .0008*n*n;
  float glow = exp(-r*430.)*.12 + exp(-r*r/(size*size));
  if (n>.994) {
    glow += .4*exp(-min(abs(d.x),abs(d.y))*1900.-r*145.);
  }
  return glow * pow(n, 5.) * (.82+.18*sin(time*1.7+120.*n));
}

// Intersect the camera ray with a sphere and a tilted ring plane. The
// near half of the rings crosses the disk; the far half disappears behind it.
vec3 satellite(vec3 sky, vec2 p, float radius) {
  float tilt = .39 + .065*sin(time*.16) + aim.x*.08;
  vec2 q = mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p/radius;
  float r = length(q);
  if (r>2.4) return sky;
  vec3 sun = normalize(vec3(-.86,-.49,-.52));
  float opening = .21 + .04*sin(time*.13);
  float planeZ = -q.y*sqrt(1.-opening*opening)/opening;
  vec3 plane = vec3(q,planeZ);
  float rad = length(plane);
  vec3 color = sky;
  vec3 light = vec3(1.,.68,.41);
  float edge = 1.5/(resolution.y*radius);
  if (r < 1.+edge) {
    vec3 N = vec3(q,sqrt(max(0.,1.-r*r)));
    float lambert = max(0.,dot(N,sun));
    float bands = cloud(vec2(atan(N.x,N.z)*1.4 + time*.04, N.y*35.));
    float fresnel = pow(1.-N.z, 3.);
    vec3 disk = vec3(.043,.038,.052) + light * (.58 + .57*bands) * sqrt(lambert)
      + light * fresnel * (.10 + 1.3*lambert);
    color = mix(disk,sky,smoothstep(1.-edge,1.+edge,r));
  } else {
    color += light * exp(-(r-1.)*5.)*.08;
  }
  if (rad>1.22 && rad<2.26 && (planeZ>0. || r>1.)) {
    float shadow = length(plane + sun*max(0.,-dot(plane,sun)));
    float dust = .28 + .39*noise(vec2(rad*21.,3.));
    dust *= smoothstep(1.22,1.5,rad)*(1.-smoothstep(1.95,2.26,rad));
    dust *= .12+.88*smoothstep(.018,.038,abs(rad-1.85));
    color = mix(color,light*(.2+.65*smoothstep(.88,1.06,shadow)),dust);
  }
  return color;
}

// Sample a rotating world in spherical coordinates. Screen derivatives of
// its ridged height field approximate relief under low-angle sunlight.
vec3 surface(vec3 N, float depth, float dx) {
  vec2 uv = vec2(atan(N.x,N.y), asin(N.z)) * 14.;
  uv.x += time*.035;
  vec2 drift = vec2(cloud(uv*.45), cloud(uv*.58+2.));
  float mass = cloud(uv + 1.6*drift);
  float ridges = abs(cloud(uv*4.+drift*3.)-.5);
  float grit = noise(uv*120.)*.82;
  float h = mass - ridges*.38 + .042*grit;
  float slope = dFdy(h)*resolution.y;
  float terrain = smoothstep(.26,.65,h);
  float shine = smoothstep(0.,115.,-slope) * terrain;
  float light = exp(-depth*12.)*(.26+.95*exp(-abs(dx)*3.));
  vec3 rocks = vec3(1.,.55,.34)*(shine*1.25 + terrain*.24 + .028)*light;
  rocks += vec3(.28,.27,.34)*(.4+terrain)*exp(-depth*8.)*(.3+grit*.6);
  return rocks + vec3(.011,.012,.021);
}

void main() {
  vec2 uv = gl_FragCoord.xy/resolution;
  float aspect = resolution.x/resolution.y;
  vec2 p = (uv-.5)*vec2(aspect,1.);
  float compact = 1.-smoothstep(.75,1.35,aspect);
  vec2 skyPos = p + aim*.007 + vec2(time*.0008,0.);
  float dust = cloud(skyPos*4. + 3.);
  float belt = exp(-abs(p.y-.2*p.x-.06)*4.);
  vec3 sky = vec3(.016,.018,.033) + vec3(.10,.081,.11)*dust*dust*(1.+belt);
  sky += vec3(.8,.85,1.)*stars(skyPos,54.)*.42;
  sky += vec3(1.,.83,.72)*stars(p+aim*.017+vec2(time*.002,0.),17.)*.82;
  vec2 moon = vec2(aspect*(.366+.010*compact),.298+.039*compact)
    + vec2(.014*sin(time*.12),.012*cos(time*.25)) - aim*.022;
  sky = satellite(sky,p-moon,mix(.066,.018,compact));

  float radius = max(.86, .95*aspect*aspect);
  float top = -.225 - .022 * compact + aim.y*.012 + .006*sin(time*.25) + .024*energy;
  vec2 delta = p - vec2(aim.x*.025,top-radius);
  float depth = radius-length(delta);
  float dx = p.x + .135*aspect - .03*sin(time*.16) + aim.x*.02;
  float daylight = exp(-abs(dx)*3.);
  vec3 color = sky;
  float pixel = 1./resolution.y;
  if (depth > -pixel) {
    vec3 N = vec3(delta,sqrt(max(0.,radius*radius-dot(delta,delta))))/radius;
    color = mix(sky,surface(N,max(0.,depth),dx),smoothstep(-pixel,pixel,depth));
  }
  float air = abs(depth)*(depth>0. ? 1.9 : 1.);
  float beams = .47+.62*dust;
  float flare = length(vec2(dx,depth*2.));
  vec3 amber = vec3(1.,.315,.089);
  vec3 gold = vec3(1.,.63,.29);
  color += amber*exp(-air*9.)*(.15+.92*daylight)*beams;
  color += amber*exp(-air*39.)*(.27+.83*daylight);
  color += gold*exp(-air*182.)*(.65+daylight);
  color += vec3(1.,.94,.84)*exp(-air*610.);
  color += gold*(exp(-flare*11.)*.96+exp(-flare*34.)*1.5);
  color += vec3(1.,.89,.71)*exp(-abs(depth)*203.-abs(dx)*6.);
  // A narrow traveling pulse follows the active research stage.
  color += gold*energy*exp(-abs(depth)*40.-abs(uv.x-phase)*14.);
  color *= .26 + .74*smoothstep(0.,.16,uv.y);
  color += (hash(gl_FragCoord.xy)-.5)/125.;
  gl_FragColor = vec4(color,1.);
}
