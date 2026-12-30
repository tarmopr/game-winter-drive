// Some phones return NaN where desktop chips forgive: pow of a negative number, sqrt below zero, acos beyond one. This makes every chip as strict.
export const failOnBrokenMaths = () => {
  const V = ['float', 'vec2', 'vec3', 'vec4'],
    bad = 'uintBitsToFloat(0x7fc00000u+uint(gl_FragCoord.x<0.0))';
  const P = WebGL2RenderingContext.prototype,
    o = P.shaderSource;
  P.shaderSource = function (s, src) {
    if (this.getShaderParameter(s, this.SHADER_TYPE) === this.FRAGMENT_SHADER) {
      const one = `float strictPow(float x,float y){return (x<0.0&&true)||(x==0.0&&y<=0.0)?${bad}:pow(x,y);}\nfloat strictSqrt(float x){return x<0.0?${bad}:sqrt(x);}\nfloat strictAcos(float x){return abs(x)>1.0?${bad}:acos(x);}\nfloat strictAsin(float x){return abs(x)>1.0?${bad}:asin(x);}\n`;
      const more = V.slice(1)
        .map((v, i) => {
          const c = ['x', 'y', 'z', 'w'].slice(0, i + 2);
          const f = (n, a) => `${v} ${n}(${v} x${a ? ',' + v + ' y' : ''}){return ${v}(${c.map((k) => `${n}(x.${k}${a ? ',y.' + k : ''})`)});}\n`;
          return f('strictPow', 1) + f('strictSqrt');
        })
        .join('');
      const lines = src.replace(/\b(pow|sqrt|acos|asin)(\s*\()/g, (m, n, b) => 'strict' + n[0].toUpperCase() + n.slice(1) + b).split('\n');
      let at = lines.findIndex((l) => /precision\s+highp\s+int/.test(l));
      if (at < 0) at = lines.findIndex((l) => /precision\s+\w+\s+float/.test(l));
      if (at < 0) console.warn('no precision line');
      lines.splice(at + 1, 0, one + more);
      src = lines.join('\n');
    }
    return o.call(this, s, src);
  };
};
