'use strict';
// Triangles are p,e1,e2, with material in p.w. Pre-order BVH nodes store an
// escape link, so a rejected box or a leaf needs no per-ray traversal stack.
function cutStone() {
  const triangles=[], r=1.44;
  function vertex(i, radius, height) {
    const t=i*Math.PI/16+.155, x=radius*Math.cos(t), z=radius*Math.sin(t);
    const a=.27, b=.445, X=x*Math.cos(a)-height*Math.sin(a), Y=x*Math.sin(a)+height*Math.cos(a);
    return [X*r,1.56+r*(Y*Math.cos(b)-z*Math.sin(b)),r*(Y*Math.sin(b)+z*Math.cos(b))];
  }
  function triangle(a,b,c){triangles.push([a,b,c,7])}
  const center=vertex(0,0,.347), tip=vertex(0,0,-.886);
  for(let i=0;i<32;i+=4) {
    const table=vertex(i,.55,.347), next=vertex(i+4,.55,.347);
    const main=vertex(i,1,.027), star=vertex(i+2,.772,.230913), prev=vertex(i-2,.772,.230913);
    triangle(center,table,next);
    triangle(table,star,next);
    triangle(table,main,star);triangle(table,prev,main);
    const low=vertex(i,1,-.027), half=vertex(i+2,.253,-.685), last=vertex(i-2,.253,-.685);
    triangle(tip,low,half);triangle(tip,last,low);
    for(let j=i;j<i+4;j++){
      const p=vertex(j,1,.027),q=vertex(j+1,1,.027),u=vertex(j,1,-.027),v=vertex(j+1,1,-.027);
      triangle(p,q,v);triangle(p,v,u);
      triangle(star,p,q);triangle(half,u,v);
    }
  }
  return triangles;
}
function knot() {
  const n=1152,m=48,triangles=[],rows=[];
  const spine=t=>[.55*(Math.sin(t)+2*Math.sin(2*t)),1.81+.55*(Math.cos(t)-2*Math.cos(2*t)),-.57*Math.sin(3*t)];
  for(let i=0;i<n;i++){
    const t=i*2*Math.PI/n,p=spine(t), tangent=unit(sub(spine(t+.0001),spine(t-.0001)));
    const b=unit(cross(tangent,[0,0,1])),c=cross(b,tangent),row=[];
    for(let j=0;j<m;j++){
      const a=j*2*Math.PI/m;
      const profile=.344+.018*Math.cos(t*96)+.009*Math.cos(192*t)+.024*Math.cos(8*a+24*t);
      row.push(add(p,add(mul(b,profile*Math.cos(a)),mul(c,profile*Math.sin(a)))));
    }
    rows.push(row);
  }
  // Smooth only the turned metal. Keep each cut of the gem faceted.
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const a=sub(rows[i][(j+1)%m],rows[i][(j+m-1)%m]);
    const b=sub(rows[(i+1)%n][j],rows[(i+n-1)%n][j]);
    rows[i][j].normal=unit(cross(a,b));
  }
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const a=rows[i],b=rows[(i+1)%n],k=(j+1)%m,mat=i%12===5||i%12===6?9:8;
    triangles.push([a[j],a[k],b[k],mat],[a[j],b[k],b[j],mat]);
  }
  return triangles;
}
function buildBVH(triangles) {
  const size=triangles.length, centers=new Float32Array(3*size);
  const ids=new Uint32Array(size), primitives=new Float32Array(12*size),tree=new Float32Array(16*size);
  triangles.forEach(([a,b,c],i)=>{
    ids[i]=i;
    for(let j=0;j<3;j++) centers[i*3+j]=(a[j]+b[j]+c[j])/3;
  });
  const normals=triangles[0][0].normal?new Float32Array(size*12):null;
  let nodes=0;
  function recurse(lo,hi) {
    const slot=8*nodes++,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=lo;i<hi;i++){
      const tri=triangles[ids[i]];
      for(let j=0;j<3;j++)for(let k=0;k<3;k++){
        const v=tri[j][k];
        if(v<min[k])min[k]=v;
        if(v>max[k])max[k]=v;
      }
    }
    for(let k=0;k<3;k++){
      tree[slot+k]=min[k]-.00001;tree[slot+4+k]=max[k]+.00001;
    }
    if(hi-lo>5) {
      let axis=0;
      for(let k=1;k<3;k++)if(max[k]-min[k]>max[axis]-min[axis])axis=k;
      const pivot=(max[axis]+min[axis])*.5;
      let mid=lo;
      for(let i=lo;i<hi;i++){
        const id=ids[i];
        if(centers[id*3+axis]<pivot){ids[i]=ids[mid];ids[mid++]=id}
      }
      if(mid===lo||mid===hi)mid=(lo+hi)>>1;
      recurse(lo,mid);recurse(mid,hi);
    } else {
      tree[slot+7]=lo*8+hi-lo;
      for(let i=lo;i<hi;i++){
        const [a,b,c,mat]=triangles[ids[i]];
        if(normals){
          normals.set(a.normal,i*12);normals.set(b.normal,i*12+4);normals.set(c.normal,i*12+8);
        }
        primitives.set(a,i*12);primitives[i*12+3]=mat;
        primitives.set(sub(b,a),i*12+4);primitives.set(sub(c,a),i*12+8);
      }
    }
    tree[slot+3]=nodes;
  }
  recurse(0,size);
  return {tree:tree.slice(0,8*nodes),primitives,normals,nodes,size};
}
