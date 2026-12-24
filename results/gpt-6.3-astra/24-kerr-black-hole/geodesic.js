"use strict";
// M = G = c = 1. The renderer and the diagnostics include this same GLSL.
const Kerr = (() => {
  function isco(a, sense=1) {
    const z1 = 1 + Math.cbrt(1-a*a)*(Math.cbrt(1+a)+Math.cbrt(1-a));
    const z2 = Math.sqrt(3*a*a + z1*z1);
    return 3+z2-sense*Math.sqrt((3-z1)*(3+z1+2*z2));
  }
  const glsl = `
  // The independent variable is past-directed Mino time.
  // y=(n,1/r). n is a unit vector in a frame that removes the drag in phi.
  struct Orbit {
    float E, L, K, Q, C, aE2, a2Q;
  };
  Orbit orbit(float a, float E, float L, vec3 n, vec3 v) {
    float aE2 = a*a*E*E;
    float K = dot(v,v)-aE2*n.z*n.z;
    float Q = K-L*L;
    return Orbit(E,L,K,Q,K-2.*a*E*L+aE2,aE2,a*a*Q);
  }
  vec4 force(Orbit o, vec4 y) {
    vec3 f = -(o.K+2.*o.aE2*y.z*y.z)*y.xyz;
    f.z += o.aE2*y.z;
    return vec4(f, y.w*(o.aE2-o.K+y.w*(3.*o.C-2.*o.a2Q*y.w)));
  }
  // Fourth order Runge-Kutta-Nystrom. No branch changes at turning points.
  void advance(Orbit o, inout vec4 y, inout vec4 v, float h, out vec4 mid, out vec4 vm) {
    float hh=h*h;
    vec4 k1=force(o,y);
    mid=y+0.5*h*v+(0.125*hh)*k1;
    vec4 k2=force(o,mid);
    vec4 k3=force(o,y+h*v+(0.5*hh)*k2);
    vm=v+h*(0.25*k1+0.25*k2);
    y+=h*v+(hh/6.)*(k1+2.*k2);
    v+=(h/6.)*(k1+4.*k2+k3);
  }
  float stepSize(Orbit o, float u, float phase) {
    return phase*inversesqrt(max(0.25,o.K+2.*o.aE2+u*(o.C+abs(o.a2Q)*u)));
  }
  vec4 interpolateRay(vec4 x, vec4 v, vec4 y, vec4 w, float h, float t) {
    return mix(x,y,t*t*(3.-2.*t))+h*t*(1.-t)*mix(v,-w,t);
  }
  float crossing(float x, float dx, float y, float dy, float h) {
    float t=clamp(x/(x-y),0.,1.);
    float err=mix(x,y,t*t*(3.-2.*t))+h*t*(1.-t)*mix(dx,-dy,t);
    return clamp(t+err/(x-y),0.,1.);
  }
  float isco(float a, float sense) {
    float z1=1.+pow(1.-a*a,1./3.)*(pow(1.+a,1./3.)+pow(1.-a,1./3.));
    float z2=sqrt(3.*a*a+z1*z1);
    return 3.+z2-sense*sqrt(max(0.,(3.-z1)*(3.+z1+2.*z2)));
  }`;
  return {isco, glsl};
})();
