/* Grapple City (Three.js bundled, MIT License) - Self-contained file:// build */
(()=>{var He=(n,t,e)=>()=>{if(e)throw e[0];try{return n&&(t=n(n=0)),t}catch(i){throw e=[i],i}};var bu=(n,t)=>()=>{try{return t||n((t={exports:{}}).exports,t),t.exports}catch(e){throw t=0,e}};var rt,ve,Ve,te,ac,j,ti=He(()=>{rt={GRAVITY:24,FIXED_DT:.008333333333333333,MAX_FRAME_DT:.05,MAX_STEP_DIST:.14,PLAYER_RADIUS:.45,PLAYER_HEIGHT:1.8,PLAYER_HALF_H:.9,GROUND_SPEED:13.5,GROUND_ACCEL:72,GROUND_FRICTION:10.5,JUMP_SPEED:12.2,COYOTE_TIME:.15,JUMP_BUFFER:.15,AIR_ACCEL:18,AIR_MAX_STEER_SPEED:22,AIR_DRAG_THRESHOLD:48,AIR_HIGH_DRAG:.042,MAX_AIR_SPEED:68,GRAPPLE_MIN_RANGE:6,GRAPPLE_MAX_RANGE:138,ROPE_MIN_LENGTH:3.2,REEL_SPEED:21,REEL_PUMP_BONUS:5.5,SWING_STEER_ACCEL:13.5,SWING_RELEASE_JUMP_UP:8.8,SWING_RELEASE_JUMP_FWD:5.2,WRAP_MARGIN:.025,MAX_WRAPS:8,WALL_RUN_MIN_SPEED:7,WALL_RUN_CRUISE_SPEED:20.5,WALL_RUN_GRAVITY_SCALE:.16,WALL_RUN_MAX_TIME:2.8,WALL_RUN_COOLDOWN:.22,WALL_KICK_OUT:13.5,WALL_KICK_UP:14.2,WALL_KICK_FWD:7.5,DIVE_GRAVITY_SCALE:1.82,DIVE_MAX_FALL:72,DIVE_STEER_ACCEL:24,DASH_SPEED:34,DASH_ADD_SPEED:16,DASH_DURATION:.21,DASH_COOLDOWN:.35,ROLL_DURATION:.4,ROLL_MIN_IMPACT_VY:11.5,ROLL_DIVE_CONVERT:.42,ROLL_MIN_SPEED:15},ve={BASE_FOV:68,MAX_FOV:92,BASE_DIST:5.8,MAX_DIST:8.8,HEIGHT_OFFSET:1.45,MAX_ROLL_RAD:.145,WALL_ROLL_RAD:.17,CAM_RADIUS:.38,MIN_PITCH:-1.32,MAX_PITCH:1.38},Ve={HALF_SIZE:1200,HARBOR_WATER_Z:1020,CELL_SIZE:60,DEFAULT_SEED:202604},te={FINANCIAL:"financial",REDEV:"redev",HARBOR:"harbor",MIDTOWN:"midtown"},ac={financial:"\uAE08\uC735\uAC00 \xB7 Financial Core",redev:"\uC7AC\uAC1C\uBC1C \uC9C0\uAD6C \xB7 Crane District",harbor:"\uD56D\uB9CC \uC9C0\uAD6C \xB7 Harbor Quay",midtown:"\uBBF8\uB4DC\uD0C0\uC6B4 \xB7 Terrace Quarter"},j={GROUND:"GROUND",AIR:"AIR",SWING:"SWING",WALL_RUN:"WALL_RUN",DIVE:"DIVE",AIR_DASH:"AIR_DASH",ROLL:"ROLL"}});var fi,er=He(()=>{fi=class{constructor(t=202604){this.state=t>>>0||1}next(){let t=this.state+=1831565813;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}range(t,e){return t+(e-t)*this.next()}int(t,e){return Math.floor(this.range(t,e+1))}chance(t){return this.next()<t}pick(t){return t[Math.floor(this.next()*t.length)]}}});function _o(n,t){return t>=490?te.HARBOR:Math.abs(n)<470&&t>-480&&t<490?te.FINANCIAL:n>=470||t<=-480&&n>=-80?te.REDEV:te.MIDTOWN}var ir,xo=He(()=>{ti();er();ir=class{constructor(t=Ve.DEFAULT_SEED){this.seed=t>>>0,this.halfSize=Ve.HALF_SIZE,this.waterZ=Ve.HARBOR_WATER_Z,this.cellSize=Ve.CELL_SIZE,this.gridMin=-this.halfSize-120,this.gridDim=Math.ceil((this.halfSize+120)*2/this.cellSize),this.cells=new Array(this.gridDim*this.gridDim);for(let e=0;e<this.cells.length;e++)this.cells[e]=[];this.buildings=[],this.roadsX=[],this.roadsZ=[],this.trafficLanes=[],this.plazas=[],this.piers=[],this.queryStamp=1,this._generate()}_addBuilding(t){let e=this.buildings.length,i=t.minY??0,s=t.maxY,r={id:e,minX:t.minX,maxX:t.maxX,minY:i,maxY:s,minZ:t.minZ,maxZ:t.maxZ,cx:(t.minX+t.maxX)*.5,cy:(i+s)*.5,cz:(t.minZ+t.maxZ)*.5,w:t.maxX-t.minX,h:s-i,d:t.maxZ-t.minZ,district:t.district,style:t.style||"tower",tint:t.tint??16777215,_stamp:0};this.buildings.push(r);let a=this._cellCoord(r.minX-1),o=this._cellCoord(r.maxX+1),l=this._cellCoord(r.minZ-1),c=this._cellCoord(r.maxZ+1);for(let h=l;h<=c;h++){let u=h*this.gridDim;for(let d=a;d<=o;d++)this.cells[u+d].push(r)}return r}_cellCoord(t){let e=Math.floor((t-this.gridMin)/this.cellSize);return e<0?0:e>=this.gridDim?this.gridDim-1:e}_generate(){let t=new fi(this.seed),e=this._generateAxisBlocks(t,-this.halfSize,this.halfSize,!0),i=this._generateAxisBlocks(t,-this.halfSize,this.waterZ-24,!1);for(let c=0;c<e.roads.length;c++)this.roadsZ.push(e.roads[c]);for(let c=0;c<i.roads.length;c++)this.roadsX.push(i.roads[c]);this._buildTrafficLanes(t);let s=[10405084,9156308,11718882,8103108,12834788,9218492],r=[13221552,12036246,11050902,13940370,10196366],a=[14205864,13218201,13945016,12298392,13023404,13809564],o=[9213858,10397098,8161942,11050642],l=[13716796,2914472,3116924,14195499,6122882,13067314];for(let c=0;c<i.spans.length;c++){let h=i.spans[c],u=h.min+3,d=h.max-3;if(!(d-u<18))for(let g=0;g<e.spans.length;g++){let x=e.spans[g],m=x.min+3,f=x.max-3;if(f-m<18)continue;let b=(m+f)*.5,y=(u+d)*.5,A=_o(b,y);if(Math.abs(b)<42&&Math.abs(y)<42){this.plazas.push({minX:m,maxX:f,minZ:u,maxZ:d,district:A}),this._addBuilding({minX:b-14,maxX:b+14,minY:0,maxY:16,minZ:y-14,maxZ:y+14,district:A,style:"glass",tint:10931424});continue}A===te.FINANCIAL?this._populateFinancialBlock(t,m,f,u,d,s):A===te.REDEV?this._populateRedevBlock(t,m,f,u,d,r):A===te.HARBOR?this._populateHarborBlock(t,m,f,u,d,o,l):this._populateMidtownBlock(t,m,f,u,d,a)}}this._populateHarborWaterfront(t,l)}_generateAxisBlocks(t,e,i,s){let r=[],a=[],o=e,l=0;for(;o<i-45;){let c=l%3===0||Math.abs(o)<40,h=!s&&o>480,u=h?t.range(24,34):c?t.range(24,30):t.range(16,22);l>0&&(a.push({center:o+u*.5,width:u,isMajor:c}),o+=u);let d=h?t.range(72,118):Math.abs(o)<460?t.range(54,86):t.range(60,96),p=Math.min(i,o+d);p-o>=28&&r.push({min:o,max:p}),o=p,l++}return{spans:r,roads:a}}_buildTrafficLanes(t){for(let e of this.roadsX){if(e.center>this.waterZ-16)continue;let i=Math.max(3.6,e.width*.24),s=e.isMajor?22:16;this.trafficLanes.push({axis:"x",coord:e.center-i,dir:1,min:-this.halfSize,max:this.halfSize,speed:s+t.range(-2,4)}),this.trafficLanes.push({axis:"x",coord:e.center+i,dir:-1,min:-this.halfSize,max:this.halfSize,speed:s+t.range(-2,4)})}for(let e of this.roadsZ){let i=Math.max(3.6,e.width*.24),s=e.isMajor?22:16;this.trafficLanes.push({axis:"z",coord:e.center+i,dir:1,min:-this.halfSize,max:this.waterZ-26,speed:s+t.range(-2,4)}),this.trafficLanes.push({axis:"z",coord:e.center-i,dir:-1,min:-this.halfSize,max:this.waterZ-26,speed:s+t.range(-2,4)})}}_populateFinancialBlock(t,e,i,s,r,a){let o=i-e,l=r-s,c=(e+i)*.5,h=(s+r)*.5,u=Math.hypot(c,h),d=Math.max(0,1-u/560);if(t.chance(.06)){this.plazas.push({minX:e,maxX:i,minZ:s,maxZ:r,district:te.FINANCIAL});return}let p=o>62&&t.chance(.65),g=!p&&l>62&&t.chance(.65),x=[];if(p){let m=t.range(10,16),f=(e+i)*.5+t.range(-5,5);x.push([e,f-m*.5,s,r]),x.push([f+m*.5,i,s,r])}else if(g){let m=t.range(10,16),f=(s+r)*.5+t.range(-5,5);x.push([e,i,s,f-m*.5]),x.push([e,i,f+m*.5,r])}else x.push([e,i,s,r]);for(let[m,f,v,b]of x){let y=f-m,A=b-v;if(y<14||A<14)continue;let M=t.range(1.5,Math.min(6,y*.14)),_=t.range(1.5,Math.min(6,A*.14)),S=m+M,I=f-M,w=v+_,R=b-_,P=t.range(92,165)+d*t.range(35,85),C=t.pick(a);if(P>145&&I-S>24&&R-w>24&&t.chance(.62)){let D=t.range(24,44);this._addBuilding({minX:S,maxX:I,minY:0,maxY:D,minZ:w,maxZ:R,district:te.FINANCIAL,style:"glass",tint:C});let N=t.range(3.5,6.5),k=P*t.range(.76,.88);this._addBuilding({minX:S+N,maxX:I-N,minY:D,maxY:k,minZ:w+N,maxZ:R-N,district:te.FINANCIAL,style:"glass",tint:C});let z=N+t.range(3,5.5);I-S-z*2>=10&&R-w-z*2>=10&&this._addBuilding({minX:S+z,maxX:I-z,minY:k,maxY:P,minZ:w+z,maxZ:R-z,district:te.FINANCIAL,style:"glass",tint:13624560})}else if(this._addBuilding({minX:S,maxX:I,minY:0,maxY:P,minZ:w,maxZ:R,district:te.FINANCIAL,style:"glass",tint:C}),I-S>18&&R-w>18&&t.chance(.5)){let D=(I-S)*.42,N=(R-w)*.42,k=(S+I)*.5,z=(w+R)*.5;this._addBuilding({minX:k-D*.5,maxX:k+D*.5,minY:P,maxY:P+t.range(6,14),minZ:z-N*.5,maxZ:z+N*.5,district:te.FINANCIAL,style:"cap",tint:6452098})}}}_populateRedevBlock(t,e,i,s,r,a){let o=i-e,l=r-s;if(t.chance(.24)){this.plazas.push({minX:e,maxX:i,minZ:s,maxZ:r,district:te.REDEV});let p=t.range(e+12,i-12),g=t.range(s+12,r-12),x=t.range(85,142),m=2.4;this._addBuilding({minX:p-m,maxX:p+m,minY:0,maxY:x,minZ:g-m,maxZ:g+m,district:te.REDEV,style:"crane",tint:15242788});let f=t.range(36,58),v=t.chance(.5),b=x-4;v?this._addBuilding({minX:p-f*.35,maxX:p+f*.65,minY:b,maxY:b+3.4,minZ:g-1.8,maxZ:g+1.8,district:te.REDEV,style:"crane",tint:15902510}):this._addBuilding({minX:p-1.8,maxX:p+1.8,minY:b,maxY:b+3.4,minZ:g-f*.35,maxZ:g+f*.65,district:te.REDEV,style:"crane",tint:15902510}),o>40&&l>40&&this._addBuilding({minX:e+4,maxX:e+20,minY:0,maxY:t.range(14,28),minZ:s+4,maxZ:s+22,district:te.REDEV,style:"concrete",tint:t.pick(a)});return}let c=o>54?2:1,h=l>54?2:1,u=o/c,d=l/h;for(let p=0;p<h;p++)for(let g=0;g<c;g++){if(t.chance(.18))continue;let x=t.range(4,8),m=e+g*u+x*.5,f=e+(g+1)*u-x*.5,v=s+p*d+x*.5,b=s+(p+1)*d-x*.5;if(f-m<12||b-v<12)continue;let y=t.chance(.28)?t.range(90,145):t.range(34,82),A=t.pick(a);if(this._addBuilding({minX:m,maxX:f,minY:0,maxY:y,minZ:v,maxZ:b,district:te.REDEV,style:"concrete",tint:A}),t.chance(.35)&&f-m>18&&b-v>18){let M=(m+f)*.5,_=(v+b)*.5;this._addBuilding({minX:M-4.5,maxX:M+4.5,minY:y,maxY:y+t.range(12,26),minZ:_-4.5,maxZ:_+4.5,district:te.REDEV,style:"crane",tint:14248747})}}}_populateHarborBlock(t,e,i,s,r,a,o){let l=i-e,c=r-s,h=t.next();if(h<.45){let u=t.range(3,8),d=t.range(3,8),p=t.range(16,36);this._addBuilding({minX:e+u,maxX:i-u,minY:0,maxY:p,minZ:s+d,maxZ:r-d,district:te.HARBOR,style:"warehouse",tint:t.pick(a)})}else if(h<.8){let u=Math.max(2,Math.floor(l/24)),d=Math.max(2,Math.floor(c/20)),p=l/u,g=c/d;for(let x=0;x<d;x++)for(let m=0;m<u;m++){if(t.chance(.35))continue;let f=e+m*p+3,v=e+(m+1)*p-3,b=s+x*g+3,y=s+(x+1)*g-3;if(v-f<8||y-b<6)continue;let A=t.int(2,6);this._addBuilding({minX:f,maxX:v,minY:0,maxY:A*3.2,minZ:b,maxZ:y,district:te.HARBOR,style:"container",tint:t.pick(o)})}if(t.chance(.55)){let x=(e+i)*.5,m=(s+r)*.5,f=t.range(52,74),v=Math.min(l*.42,26);this._addBuilding({minX:x-v-2.2,maxX:x-v+2.2,minY:0,maxY:f,minZ:m-2.4,maxZ:m+2.4,district:te.HARBOR,style:"crane",tint:14239803}),this._addBuilding({minX:x+v-2.2,maxX:x+v+2.2,minY:0,maxY:f,minZ:m-2.4,maxZ:m+2.4,district:te.HARBOR,style:"crane",tint:14239803}),this._addBuilding({minX:x-v-6,maxX:x+v+6,minY:f-4.2,maxY:f,minZ:m-2.6,maxZ:m+2.6,district:te.HARBOR,style:"crane",tint:15096652})}}else{let u=(e+i)*.5,d=(s+r)*.5,p=Math.min(l*.34,t.range(13,22)),g=Math.min(c*.34,t.range(13,22));this._addBuilding({minX:u-p,maxX:u+p,minY:0,maxY:t.range(54,92),minZ:d-g,maxZ:d+g,district:te.HARBOR,style:"warehouse",tint:10071740})}}_populateHarborWaterfront(t,e){for(let i=-920;i<=920;i+=460){let r=this.waterZ,a=this.halfSize-10;this.piers.push({minX:i-135*.5,maxX:i+135*.5,minZ:r,maxZ:a});for(let o of[r+52,r+132]){let l=t.range(64,84),c=14;this._addBuilding({minX:i-c-2.5,maxX:i-c+2.5,minY:0,maxY:l,minZ:o-2.6,maxZ:o+2.6,district:te.HARBOR,style:"crane",tint:13187890}),this._addBuilding({minX:i+c-2.5,maxX:i+c+2.5,minY:0,maxY:l,minZ:o-2.6,maxZ:o+2.6,district:te.HARBOR,style:"crane",tint:13187890}),this._addBuilding({minX:i-c-24,maxX:i+c+24,minY:l-4.5,maxY:l,minZ:o-2.8,maxZ:o+2.8,district:te.HARBOR,style:"crane",tint:14634818})}for(let o=r+20;o<a-24;o+=28)this._addBuilding({minX:i-46,maxX:i-26,minY:0,maxY:t.int(2,5)*3.4,minZ:o,maxZ:o+18,district:te.HARBOR,style:"container",tint:t.pick(e)})}}_populateMidtownBlock(t,e,i,s,r,a){let o=i-e,l=r-s;if(t.chance(.11)){this.plazas.push({minX:e,maxX:i,minZ:s,maxZ:r,district:te.MIDTOWN});return}let c=o>52?2:1,h=l>52?2:1,u=o/c,d=l/h;for(let p=0;p<h;p++)for(let g=0;g<c;g++){let x=t.range(2.5,5.5),m=e+g*u+x,f=e+(g+1)*u-x,v=s+p*d+x,b=s+(p+1)*d-x;if(f-m<12||b-v<12)continue;let y=t.range(46,118),A=t.pick(a);if(this._addBuilding({minX:m,maxX:f,minY:0,maxY:y,minZ:v,maxZ:b,district:te.MIDTOWN,style:"midtown",tint:A}),t.chance(.45)&&f-m>18&&b-v>18){let M=t.range(3.5,6);this._addBuilding({minX:m+M,maxX:f-M,minY:y,maxY:y+t.range(8,20),minZ:v+M,maxZ:b-M,district:te.MIDTOWN,style:"midtown",tint:14865342})}}}queryXZ(t,e,i,s,r=[]){r.length=0;let a=++this.queryStamp,o=this._cellCoord(t),l=this._cellCoord(e),c=this._cellCoord(i),h=this._cellCoord(s);for(let u=c;u<=h;u++){let d=u*this.gridDim;for(let p=o;p<=l;p++){let g=this.cells[d+p];for(let x=0;x<g.length;x++){let m=g[x];m._stamp!==a&&(m._stamp=a,m.maxX>=t&&m.minX<=e&&m.maxZ>=i&&m.minZ<=s&&r.push(m))}}}return r}raycast(t,e,i,s,r,a,o,l=-1,c=1e-4){let h=t+s*o,u=i+a*o,d=Math.min(t,h)-1,p=Math.max(t,h)+1,g=Math.min(i,u)-1,x=Math.max(i,u)+1,m=Math.abs(s)>1e-9?1/s:s>=0?1e12:-1e12,f=Math.abs(r)>1e-9?1/r:r>=0?1e12:-1e12,v=Math.abs(a)>1e-9?1/a:a>=0?1e12:-1e12,b=++this.queryStamp,y=this._cellCoord(d),A=this._cellCoord(p),M=this._cellCoord(g),_=this._cellCoord(x),S=o,I=null;for(let w=M;w<=_;w++){let R=w*this.gridDim;for(let P=y;P<=A;P++){let C=this.cells[R+P];for(let D=0;D<C.length;D++){let N=C[D];if(N._stamp===b||(N._stamp=b,N.id===l))continue;let k=(N.minX-t)*m,z=(N.maxX-t)*m,X=Math.min(k,z),G=Math.max(k,z),Y=0,et=k<z?-1:1,ot=(N.minY-e)*f,It=(N.maxY-e)*f,Z=Math.min(ot,It),st=Math.max(ot,It);if(Z>X&&(X=Z,Y=1,et=ot<It?-1:1),st<G&&(G=st),G<X)continue;let ht=(N.minZ-i)*v,ft=(N.maxZ-i)*v,at=Math.min(ht,ft),St=Math.max(ht,ft);at>X&&(X=at,Y=2,et=ht<ft?-1:1),St<G&&(G=St),G>=Math.max(X,c)&&X>=c&&X<S&&(S=X,I={dist:X,x:t+s*X,y:e+r*X,z:i+a*X,nx:Y===0?et:0,ny:Y===1?et:0,nz:Y===2?et:0,building:N})}}}return I}isPointOnBuildingSurface(t,e,i,s,r=.02){let a=this.buildings[s];if(!a||t<a.minX-r||t>a.maxX+r||e<a.minY-r||e>a.maxY+r||i<a.minZ-r||i>a.maxZ+r)return!1;let o=Math.min(Math.abs(t-a.minX),Math.abs(t-a.maxX)),l=Math.min(Math.abs(e-a.minY),Math.abs(e-a.maxY)),c=Math.min(Math.abs(i-a.minZ),Math.abs(i-a.maxZ));return Math.min(o,l,c)<=r}getBuildingPenetration(t,e,i,s=0){let r=Math.abs(s)+.1,a=this.queryXZ(t-r,t+r,i-r,i+r),o=0,l=null;for(let c=0;c<a.length;c++){let h=a[c];if(t>h.minX+s&&t<h.maxX-s&&e>h.minY+s&&e<h.maxY-s&&i>h.minZ+s&&i<h.maxZ-s){let u=Math.min(t-(h.minX+s),h.maxX-s-t),d=Math.min(e-(h.minY+s),h.maxY-s-e),p=Math.min(i-(h.minZ+s),h.maxZ-s-i),g=Math.min(u,d,p);g>o&&(o=g,l=h)}}return{depth:o,building:l}}getSupportHeightAt(t,e){let i=this.queryXZ(t-.5,t+.5,e-.5,e+.5),s=0;for(let r=0;r<i.length;r++){let a=i[r];t>=a.minX&&t<=a.maxX&&e>=a.minZ&&e<=a.maxZ&&a.maxY>s&&(s=a.maxY)}return s}isOverWater(t,e){if(e<=this.waterZ)return!1;for(let i=0;i<this.piers.length;i++){let s=this.piers[i];if(t>=s.minX&&t<=s.maxX&&e>=s.minZ&&e<=s.maxZ)return!1}return!0}}});function vo(n,t,e,i){let s=Math.max(i.minX,Math.min(i.maxX,n)),r=Math.max(i.minY,Math.min(i.maxY,t)),a=Math.max(i.minZ,Math.min(i.maxZ,e)),o=Math.abs(s-i.minX),l=Math.abs(i.maxX-s),c=Math.abs(r-i.minY),h=Math.abs(i.maxY-r),u=Math.abs(a-i.minZ),d=Math.abs(i.maxZ-a),p=Math.min(o,l,c,h,u,d),g=0,x=0,m=0,f=s,v=r,b=a;return p===o?(f=i.minX,g=-1):p===l?(f=i.maxX,g=1):p===h?(v=i.maxY,x=1):p===c?(v=i.minY,x=-1):p===u?(b=i.minZ,m=-1):(b=i.maxZ,m=1),{x:f,y:v,z:b,nx:g,ny:x,nz:m}}function Tu(n,t,e,i,s,r,a,o){let l=vo(s,r,a,o),c=l.x-t,h=l.y-e,u=l.z-i,d=Math.hypot(c,h,u);if(d<rt.GRAPPLE_MIN_RANGE||d>rt.GRAPPLE_MAX_RANGE)return null;let p=1/d,g=c*p,x=h*p,m=u*p,f=n.raycast(t,e,i,g,x,m,d-.05,-1,.25);if(f){if(f.dist<rt.GRAPPLE_MIN_RANGE||f.y<2.2)return null;let v=vo(f.x,f.y,f.z,f.building);return{x:v.x,y:v.y,z:v.z,nx:f.nx,ny:f.ny,nz:f.nz,dist:f.dist,buildingId:f.building.id,building:f.building,direct:!1}}return l.y<2.2?null:{x:l.x,y:l.y,z:l.z,nx:l.nx,ny:l.ny,nz:l.nz,dist:d,buildingId:o.id,building:o,direct:!1}}function oc(n,t,e,i,s,r,a,o,l,c,h,u,d,p){let g=n.x-t,x=n.y-e,m=n.z-i,f=n.dist,v=1/f,b=g*v,y=x*v,A=m*v,M=b*o+y*l+A*c;if(M<.25)return-1e9;let _=Math.hypot(s,a),S=o,I=c,w=Math.hypot(o,c);if(w>1e-4&&(S/=w,I/=w),_>5){let ht=1/_;S=S*.55+s*ht*.45,I=I*.55+a*ht*.45}d&&(S=S*.55+h*.45,I=I*.55+u*.45);let R=Math.hypot(S,I);R>1e-4&&(S/=R,I/=R);let P=Math.hypot(g,m),C=P>.5?(g*S+m*I)/P:.5,N=1-Math.min(1.5,Math.abs(y-(p?.62:.46))*1.9),k=x<2?-4.5-(2-x)*.25:0,X=1-Math.min(1.4,Math.abs(f-(p?58:48))/68),G=n.y-f,Y=0;G>=6?Y=1.4:G>=1.5?Y=.6:Y=-1.6+Math.max(-2.5,G*.08);let et=C*1.85,ot=Math.abs(g*I-m*S)/Math.max(1,P),It=1-Math.abs(ot-.34)*1.1,Z=n.direct?1.35:0,st=r<-10&&x>16?Math.min(2,x*.04):0;return M*3.8+N*2.3+X*1.45+Y*1.7+et+It*.65+Z+k+st}function Zi(n,t,e,i,s,r,a,o,l,c,h=0,u=0,d={}){let p=d.maxRange??rt.GRAPPLE_MAX_RANGE,g=d.preferHigh??(e<26||r<-14),x=d.strictAim??!1,m=Math.hypot(o,l,c);if(m<1e-6)return null;o/=m,l/=m,c/=m;let f=n.raycast(t,e,i,o,l,c,p,-1,rt.GRAPPLE_MIN_RANGE);if(l>.88&&!f)return null;let v=Math.hypot(h,u)>.15,b=null,y=-1e8;if(f&&f.y>=2.2){let R=vo(f.x,f.y,f.z,f.building),P={x:R.x,y:R.y,z:R.z,nx:f.nx,ny:f.ny,nz:f.nz,dist:f.dist,buildingId:f.building.id,building:f.building,direct:!0},C=oc(P,t,e,i,s,r,a,o,l,c,h,u,v,g);if(C>y&&(y=C,b=P),x)return P}let A=p*.52,M=p*.65,_=t+o*A,S=i+c*A,I=n.queryXZ(_-M,_+M,S-M,S+M,Eu),w=e+24+Math.min(28,Math.max(0,-r)*.7);for(let R=0;R<I.length;R++){let P=I[R];if(P.maxY<Math.max(6,e-12))continue;let C=P.cx-t,D=Math.min(P.maxY,Math.max(P.minY,w))-e,N=P.cz-i,k=Math.hypot(C,D,N);if(k>p+Math.max(P.w,P.d)||k>.001&&(C*o+D*l+N*c)/k<.05)continue;let z=Math.max(P.minX,Math.min(P.maxX,t+o*Math.min(k,65))),X=Math.max(P.minZ,Math.min(P.maxZ,i+c*Math.min(k,65))),G=Math.max(P.minY+1,Math.min(P.maxY,w)),Y=Math.abs(t-P.minX)<Math.abs(t-P.maxX)?P.minX:P.maxX,et=Math.abs(i-P.minZ)<Math.abs(i-P.maxZ)?P.minZ:P.maxZ,ot=o>=0?P.maxX:P.minX,It=c>=0?P.maxZ:P.minZ,Z=[[z,G,X],[z,P.maxY,X],[Y,G,et],[Y,P.maxY,et],[ot,G,et],[Y,G,It]];for(let st=0;st<Z.length;st++){let ht=Z[st],ft=Tu(n,t,e,i,ht[0],ht[1],ht[2],P);if(!ft||!n.isPointOnBuildingSurface(ft.x,ft.y,ft.z,ft.buildingId,.02))continue;let at=oc(ft,t,e,i,s,r,a,o,l,c,h,u,v,g);at>y&&(y=at,b=ft)}}return b&&y>-1&&n.isPointOnBuildingSurface(b.x,b.y,b.z,b.buildingId,.02)?b:null}var Eu,nr=He(()=>{ti();Eu=[]});function wu(n){let t=[{ax:n.minX,ay:n.minY,az:n.minZ,bx:n.minX,by:n.maxY,bz:n.minZ,nx:-_e,ny:0,nz:-_e},{ax:n.maxX,ay:n.minY,az:n.minZ,bx:n.maxX,by:n.maxY,bz:n.minZ,nx:_e,ny:0,nz:-_e},{ax:n.minX,ay:n.minY,az:n.maxZ,bx:n.minX,by:n.maxY,bz:n.maxZ,nx:-_e,ny:0,nz:_e},{ax:n.maxX,ay:n.minY,az:n.maxZ,bx:n.maxX,by:n.maxY,bz:n.maxZ,nx:_e,ny:0,nz:_e},{ax:n.minX,ay:n.maxY,az:n.minZ,bx:n.maxX,by:n.maxY,bz:n.minZ,nx:0,ny:_e,nz:-_e},{ax:n.minX,ay:n.maxY,az:n.maxZ,bx:n.maxX,by:n.maxY,bz:n.maxZ,nx:0,ny:_e,nz:_e},{ax:n.minX,ay:n.maxY,az:n.minZ,bx:n.minX,by:n.maxY,bz:n.maxZ,nx:-_e,ny:_e,nz:0},{ax:n.maxX,ay:n.maxY,az:n.minZ,bx:n.maxX,by:n.maxY,bz:n.maxZ,nx:_e,ny:_e,nz:0}];return n.minY>.5&&t.push({ax:n.minX,ay:n.minY,az:n.minZ,bx:n.maxX,by:n.minY,bz:n.minZ,nx:0,ny:-_e,nz:-_e},{ax:n.minX,ay:n.minY,az:n.maxZ,bx:n.maxX,by:n.minY,bz:n.maxZ,nx:0,ny:-_e,nz:_e},{ax:n.minX,ay:n.minY,az:n.minZ,bx:n.minX,by:n.minY,bz:n.maxZ,nx:-_e,ny:-_e,nz:0},{ax:n.maxX,ay:n.minY,az:n.minZ,bx:n.maxX,by:n.minY,bz:n.maxZ,nx:_e,ny:-_e,nz:0}),t}function lc(n,t,e,i,s,r,a,o,l,c,h,u){let d=i-n,p=s-t,g=r-e,x=c-a,m=h-o,f=u-l,v=n-a,b=t-o,y=e-l,A=d*d+p*p+g*g,M=d*x+p*m+g*f,_=x*x+m*m+f*f,S=d*v+p*b+g*y,I=x*v+m*b+f*y,w=A*_-M*M,R;return w<1e-8?R=0:(R=(M*I-_*S)/w,R=Math.max(0,Math.min(1,R))),R}var Au,_e,mn,yo=He(()=>{ti();nr();Au=[],_e=Math.SQRT1_2;mn=class{constructor(t){this.city=t,this.events=[],this.onGrappleAttach=null,this.reset(0,18,0,0)}reset(t=0,e=18,i=0,s=0){this.x=t,this.y=e,this.z=i,this.vx=0,this.vy=0,this.vz=0,this.ax=0,this.ay=0,this.az=0,this._prevVx=0,this._prevVy=0,this._prevVz=0,this.state=j.AIR,this.stateTime=0,this.grounded=!1,this.groundY=0,this.coyoteTimer=0,this.jumpBufferTimer=0,this.airDashCharges=1,this.airDashCooldown=0,this.dashTimer=0,this.dashDirX=0,this.dashDirY=0,this.dashDirZ=-1,this.wallNormalX=0,this.wallNormalZ=0,this.wallBuildingId=-1,this.lastWallBuildingId=-1,this.wallRunTimer=0,this.wallCooldownTimer=0,this.wallSide=1,this.rollTimer=0,this.rollDirX=0,this.rollDirZ=-1,this.landingImpact=0,this.facingYaw=s,this.ropeActive=!1,this.ropeTaut=!1,this.ropeLength=0,this.ropeWrappedLength=0,this.ropeAnchors=[],this.ropeHandSide=1,this.ropeLengthError=0,this.tension=0,this.reeling=!1,this.currentTarget=null,this._prevGrapple=!1,this._prevJump=!1,this._prevDash=!1,this.energyRef=0,this.speed=0,this.totalEnergy=0,this.kineticEnergy=0,this.potentialEnergy=0,this.wrapEventsTotal=0,this.events.length=0,this._resolveCollisions(!1),this._updateTelemetry()}getActivePivot(){return!this.ropeActive||this.ropeAnchors.length===0?null:this.ropeAnchors[this.ropeAnchors.length-1]}getActualRopeLength(){if(!this.ropeActive||this.ropeAnchors.length===0)return 0;let t=this.ropeAnchors[this.ropeAnchors.length-1];return this.ropeWrappedLength+Math.hypot(this.x-t.x,this.y-t.y,this.z-t.z)}attachRopeToAnchor(t){if(!t||t.buildingId==null||!this.city.isPointOnBuildingSurface(t.x,t.y,t.z,t.buildingId,.02))return!1;let e=Math.hypot(t.x-this.x,t.y-this.y,t.z-this.z);if(e<rt.ROPE_MIN_LENGTH||e>rt.GRAPPLE_MAX_RANGE+1)return!1;this.ropeActive=!0,this.ropeTaut=!0,this.ropeLength=e,this.ropeWrappedLength=0,this.ropeAnchors=[{x:t.x,y:t.y,z:t.z,buildingId:t.buildingId,outNx:t.nx??0,outNy:t.ny??0,outNz:t.nz??0,isWrap:!1}],this.ropeLengthError=0,this.tension=0,this.reeling=!1,this.state=j.SWING,this.stateTime=0,this.grounded=!1,this.airDashCharges=1;let i=Math.cos(this.facingYaw),s=-Math.sin(this.facingYaw),r=(t.x-this.x)*i+(t.z-this.z)*s;return this.ropeHandSide=r>=0?1:-1,this._updateTelemetry(),this.energyRef=this.totalEnergy,this.events.push({type:"grappleAttach",anchor:this.ropeAnchors[0],dist:e}),this.onGrappleAttach&&this.onGrappleAttach(this.ropeAnchors[0]),!0}detachRope(t=!0){this.ropeActive&&(this.ropeActive=!1,this.ropeTaut=!1,this.ropeAnchors.length=0,this.ropeLength=0,this.ropeWrappedLength=0,this.ropeLengthError=0,this.tension=0,this.reeling=!1,this.state===j.SWING&&(this.state=this.grounded?j.GROUND:j.AIR,this.stateTime=0),t&&this.events.push({type:"grappleRelease",speed:this.speed}))}step(t,e){let i=Math.min(Math.max(t,1e-5),rt.MAX_FRAME_DT),s=Math.sin(e.camYaw||0),r=Math.cos(e.camYaw||0),a=-s,o=-r,l=r,c=-s,h=l*(e.moveX||0)+a*(e.moveZ||0),u=c*(e.moveX||0)+o*(e.moveZ||0),d=Math.hypot(h,u);d>1&&(h/=d,u/=d),!this.ropeActive&&!e.passiveSwingOnly?this.currentTarget=Zi(this.city,this.x,this.y+.35,this.z,this.vx,this.vy,this.vz,e.aimX,e.aimY,e.aimZ,h,u,{strictAim:!!e.strictTargetOnly}):this.ropeActive||(this.currentTarget=null);let p=!!e.grapple&&!this._prevGrapple,g=!e.grapple&&this._prevGrapple,x=!!e.jump&&!this._prevJump,m=!!e.dash&&!this._prevDash;if(this._prevGrapple=!!e.grapple,this._prevJump=!!e.jump,this._prevDash=!!e.dash,x&&(this.jumpBufferTimer=rt.JUMP_BUFFER),p&&!this.ropeActive){let C=this.currentTarget||Zi(this.city,this.x,this.y+.35,this.z,this.vx,this.vy,this.vz,e.aimX,e.aimY,e.aimZ,h,u,{strictAim:!!e.strictTargetOnly});C?this.attachRopeToAnchor(C):this.events.push({type:"grappleMiss"})}else g&&this.ropeActive&&(this.detachRope(!0),e.dive&&!this.grounded&&(this.state=j.DIVE,this.stateTime=0,this.events.push({type:"diveStart"})));m&&this.airDashCharges>0&&this.airDashCooldown<=0&&!this.grounded&&this._triggerAirDash(e,h,u);let f=Math.hypot(this.vx,this.vy,this.vz),v=Math.ceil(f*i/rt.MAX_STEP_DIST),b=Math.ceil(i/rt.FIXED_DT),y=Math.max(1,Math.min(24,Math.max(v,b))),A=i/y;this._prevVx=this.vx,this._prevVy=this.vy,this._prevVz=this.vz;for(let C=0;C<y;C++)this._subStep(A,e,h,u,d,a,o);let M=(this.vx-this._prevVx)/i,_=(this.vy-this._prevVy)/i,S=(this.vz-this._prevVz)/i,I=1-Math.exp(-i*14);this.ax+=(M-this.ax)*I,this.ay+=(_-this.ay)*I,this.az+=(S-this.az)*I;let w=Math.hypot(this.vx,this.vz),R=this.facingYaw;this.state===j.WALL_RUN||this.state===j.SWING||this.state===j.DIVE||this.state===j.AIR_DASH||this.state===j.ROLL?w>1.2&&(R=Math.atan2(-this.vx,-this.vz)):d>.15?R=Math.atan2(-h,-u):w>1.5&&(R=Math.atan2(-this.vx,-this.vz));let P=R-this.facingYaw;for(;P>Math.PI;)P-=Math.PI*2;for(;P<-Math.PI;)P+=Math.PI*2;this.facingYaw+=P*(1-Math.exp(-i*12)),this.y<=rt.PLAYER_HALF_H+.05&&this.city.isOverWater(this.x,this.z)&&(this.vy=Math.max(this.vy,16.5),this.airDashCharges=1,this.grounded=!1,this.state=j.AIR,this.stateTime=0,this.events.push({type:"waterBounce"})),this._updateTelemetry()}_triggerAirDash(t,e,i){this.ropeActive&&this.detachRope(!1),this.airDashCharges--,this.airDashCooldown=rt.DASH_COOLDOWN,this.state=j.AIR_DASH,this.stateTime=0,this.dashTimer=rt.DASH_DURATION,this.grounded=!1;let s=t.aimX,r=Math.max(-.25,Math.min(.45,t.aimY+.12)),a=t.aimZ;Math.hypot(e,i)>.25&&(s=s*.65+e*.35,a=a*.65+i*.35);let o=Math.hypot(s,r,a)||1;this.dashDirX=s/o,this.dashDirY=r/o,this.dashDirZ=a/o;let l=Math.max(0,this.vx*this.dashDirX+this.vy*this.dashDirY+this.vz*this.dashDirZ),c=Math.max(rt.DASH_SPEED,l+rt.DASH_ADD_SPEED);this.vx=this.dashDirX*c,this.vy=this.dashDirY*c,this.vz=this.dashDirZ*c,this.events.push({type:"airDash",speed:c})}_subStep(t,e,i,s,r,a,o){this.stateTime+=t,this.coyoteTimer>0&&(this.coyoteTimer=Math.max(0,this.coyoteTimer-t)),this.jumpBufferTimer>0&&(this.jumpBufferTimer=Math.max(0,this.jumpBufferTimer-t)),this.airDashCooldown>0&&(this.airDashCooldown=Math.max(0,this.airDashCooldown-t)),this.wallCooldownTimer>0&&(this.wallCooldownTimer=Math.max(0,this.wallCooldownTimer-t));let l=this.x,c=this.y,h=this.z,u=this.vy;this.state===j.SWING&&this.ropeActive?this._stepSwing(t,e,i,s,r,a,o):this.state===j.AIR_DASH?this._stepAirDash(t,e):this.state===j.WALL_RUN?this._stepWallRun(t,e,i,s,r):this.state===j.ROLL?this._stepRoll(t,e,i,s):this.state===j.DIVE?this._stepDive(t,e,i,s,r):this.state===j.GROUND?this._stepGround(t,e,i,s,r):this._stepAir(t,e,i,s,r),this.state===j.SWING&&this.ropeActive&&this._updateRopeWraps(l,c,h);let d=this._resolveCollisions(!0);this._handleContacts(d,u,e,i,s,r),this.state===j.SWING&&this.ropeActive&&this._reconcileRopeAfterCollision(d)}_stepSwing(t,e,i,s,r,a,o){if(this.jumpBufferTimer>0&&!e.passiveSwingOnly){this.jumpBufferTimer=0;let x=this.getActivePivot(),m=Math.hypot(this.vx,this.vz),f=m>1?this.vx/m:a,v=m>1?this.vz/m:o,b=1;if(x){let y=(x.y-this.y)/Math.max(1,Math.hypot(this.x-x.x,this.y-x.y,this.z-x.z));this.vy>-4&&y>.45&&(b=1.32)}this.detachRope(!1),this.vy=Math.max(this.vy+rt.SWING_RELEASE_JUMP_UP*b,11.5),this.vx+=f*rt.SWING_RELEASE_JUMP_FWD*b,this.vz+=v*rt.SWING_RELEASE_JUMP_FWD*b,this.state=j.AIR,this.stateTime=0,this.events.push({type:"swingLaunch",speed:Math.hypot(this.vx,this.vy,this.vz)}),this.x+=this.vx*t,this.y+=this.vy*t,this.z+=this.vz*t;return}let l=!!e.reel&&!e.passiveSwingOnly;this.reeling=l;let c=Math.hypot(this.vx,this.vy,this.vz),h=c>48?Math.max(.18,1-(c-48)/18):1,u=l?rt.REEL_SPEED*h:0,d=0,p=0,g=0;if(!e.passiveSwingOnly&&r>.05&&(d+=i*rt.SWING_STEER_ACCEL,g+=s*rt.SWING_STEER_ACCEL),l){let x=Math.hypot(this.vx,this.vz),m=Math.hypot(this.vx,this.vy,this.vz);if(x>2&&m<48){let f=Math.max(0,1-m/48);d+=this.vx/x*rt.REEL_PUMP_BONUS*(.35+.65*f),g+=this.vz/x*rt.REEL_PUMP_BONUS*(.35+.65*f)}else if(m>62){let f=(m-62)*.45;d-=this.vx/m*f,p-=this.vy/m*f,g-=this.vz/m*f}}this._stepSwingRattle(t,d,p,g,u)}_stepSwingRattle(t,e,i,s,r){let a=this.ropeAnchors[this.ropeAnchors.length-1],o=rt.GRAVITY,l=Math.max(rt.ROPE_MIN_LENGTH,this.ropeLength-this.ropeWrappedLength),c=l,h=0;if(r>0){let St=this.ropeWrappedLength+rt.ROPE_MIN_LENGTH,Jt=Math.max(St,this.ropeLength-r*t);h=(this.ropeLength-Jt)/t,this.ropeLength=Jt,c=Math.max(rt.ROPE_MIN_LENGTH,this.ropeLength-this.ropeWrappedLength)}let u=this.x-a.x,d=this.y-a.y,p=this.z-a.z,g=u*u+d*d+p*p,x=Math.sqrt(g),m=e,f=i-o,v=s;if(x<l-1e-4){if(h>0&&this.ropeLength-this.ropeWrappedLength>x){let L=Math.max(x,c-h*t*1.5);this.ropeLength=Math.max(this.ropeWrappedLength+rt.ROPE_MIN_LENGTH,this.ropeWrappedLength+L),c=this.ropeLength-this.ropeWrappedLength}let St=this.vx+.5*t*m,Jt=this.vy+.5*t*f,wt=this.vz+.5*t*v,jt=this.x+t*St,re=this.y+t*Jt,Ht=this.z+t*wt,be=jt-a.x,ce=re-a.y,Ne=Ht-a.z;if(Math.hypot(be,ce,Ne)<c){this.x=jt,this.y=re,this.z=Ht,this.vx=St+.5*t*m,this.vy=Jt+.5*t*f,this.vz=wt+.5*t*v,this.ropeTaut=!1,this.tension=0,this.ropeLengthError=0;return}let Pe=0,de=1;for(let L=0;L<10;L++){let E=.5*(Pe+de),H=this.x+E*t*St-a.x,tt=this.y+E*t*Jt-a.y,Q=this.z+E*t*wt-a.z;Math.hypot(H,tt,Q)<c?Pe=E:de=E}let Rt=de,Wt=Rt*t,he=(1-Rt)*t;this.x+=Wt*St,this.y+=Wt*Jt,this.z+=Wt*wt,this.vx+=Wt*m,this.vy+=Wt*f,this.vz+=Wt*v;let B=this.x-a.x,Me=this.y-a.y,ee=this.z-a.z,qt=Math.hypot(B,Me,ee)||1,ct=B/qt,xe=Me/qt,Pt=ee/qt;this.x=a.x+ct*c,this.y=a.y+xe*c,this.z=a.z+Pt*c;let Ut=this.vx*ct+this.vy*xe+this.vz*Pt;if(Ut>-h){let L=Ut+h;this.vx-=L*ct,this.vy-=L*xe,this.vz-=L*Pt}this.ropeTaut=!0,he>1e-6?this._stepSwingRattle(he,e,i,s,0):this.ropeLengthError=Math.abs(this.ropeWrappedLength+c-this.ropeLength);return}let b=this.vx+.5*t*m,y=this.vy+.5*t*f,A=this.vz+.5*t*v,M=this.x+t*b,_=this.y+t*y,S=this.z+t*A,I=M-a.x,w=_-a.y,R=S-a.z,P=I*I+w*w+R*R,C=c*c;if(P<C&&h===0){this.x=M,this.y=_,this.z=S,this.vx=b+.5*t*m,this.vy=y+.5*t*f,this.vz=A+.5*t*v,this.ropeTaut=!1,this.tension=0,this.ropeLengthError=0;return}let D=I*u+w*d+R*p,N=D*D-g*(P-C);if(N>=0&&g>1e-9){let St=(D-Math.sqrt(N))/g;this.x=M-St*u,this.y=_-St*d,this.z=S-St*p,b-=St/t*u,y-=St/t*d,A-=St/t*p,this.tension=Math.max(0,St*x/(t*t))}else{let St=Math.sqrt(P)||1,Jt=c/St;this.x=a.x+I*Jt,this.y=a.y+w*Jt,this.z=a.z+R*Jt,b=(this.x-(M-t*b))/t,y=(this.y-(_-t*y))/t,A=(this.z-(S-t*A))/t,this.tension=o}let k=b+.5*t*m,z=y+.5*t*f,X=A+.5*t*v,G=this.x-a.x,Y=this.y-a.y,et=this.z-a.z,ot=Math.hypot(G,Y,et)||1,It=G/ot,Z=Y/ot,st=et/ot,ht=k*It+z*Z+X*st,ft=-h,at=ht-ft;this.vx=k-at*It,this.vy=z-at*Z,this.vz=X-at*st,this.ropeTaut=!0,this.ropeLengthError=Math.abs(this.ropeWrappedLength+ot-this.ropeLength)}_updateRopeWraps(t,e,i){let s=0;for(;this.ropeAnchors.length>=2&&s<4;){s++;let w=this.ropeAnchors[this.ropeAnchors.length-1],R=this.ropeAnchors[this.ropeAnchors.length-2],P=R.x-w.x,C=R.y-w.y,D=R.z-w.z,N=Math.hypot(P,C,D)||1,k=this.x-w.x,z=this.y-w.y,X=this.z-w.z,G=Math.hypot(k,z,X)||1,Y=P/N+k/G,et=C/N+z/G,ot=D/N+X/G;if(Y*w.outNx+et*w.outNy+ot*w.outNz>.012){let Z=this.x-R.x,st=this.y-R.y,ht=this.z-R.z,ft=Math.hypot(Z,st,ht);if(ft>.5){let at=this.city.raycast(R.x,R.y,R.z,Z/ft,st/ft,ht/ft,ft-.35,-1,.3),St=at||this.city.raycast(this.x,this.y,this.z,-Z/ft,-st/ft,-ht/ft,ft-.35,-1,.3);if(!at&&!St){this.ropeAnchors.pop(),this._recomputeWrappedLength(),this._preserveLengthOnTopologyChange(),this.events.push({type:"ropeUnwrap"});continue}}}break}if(this.ropeAnchors.length-1>=rt.MAX_WRAPS)return;let r=this.ropeAnchors[this.ropeAnchors.length-1],a=this.x-r.x,o=this.y-r.y,l=this.z-r.z,c=Math.hypot(a,o,l);if(c<2.2)return;let h=this.city.raycast(r.x,r.y,r.z,a/c,o/c,l/c,c-.45,-1,.35);if(h||(h=this.city.raycast(this.x,this.y,this.z,-a/c,-o/c,-l/c,c-.35,-1,.35)),!h)return;let u=h.building,d=wu(u),p=t-r.x,g=e-r.y,x=i-r.z,m=this.x-r.x,f=this.y-r.y,v=this.z-r.z,b=g*v-x*f,y=x*m-p*v,A=p*f-g*m,M=Math.hypot(b,y,A),_=null,S=1/0,I=this.ropeLength-this.ropeWrappedLength;for(let w=0;w<d.length;w++){let R=d[w],P;if(M>1e-5){let ht=R.bx-R.ax,ft=R.by-R.ay,at=R.bz-R.az,St=ht*b+ft*y+at*A;if(Math.abs(St)>1e-6){let Jt=(r.x-R.ax)*b+(r.y-R.ay)*y+(r.z-R.az)*A;P=Math.max(0,Math.min(1,Jt/St))}else P=lc(R.ax,R.ay,R.az,R.bx,R.by,R.bz,r.x,r.y,r.z,this.x,this.y,this.z)}else P=lc(R.ax,R.ay,R.az,R.bx,R.by,R.bz,r.x,r.y,r.z,this.x,this.y,this.z);let C=R.ax+(R.bx-R.ax)*P+R.nx*rt.WRAP_MARGIN,D=R.ay+(R.by-R.ay)*P+R.ny*rt.WRAP_MARGIN,N=R.az+(R.bz-R.az)*P+R.nz*rt.WRAP_MARGIN,k=Math.hypot(C-r.x,D-r.y,N-r.z),z=Math.hypot(this.x-C,this.y-D,this.z-N);if(k<.45||z<.8||this.ropeLength-(this.ropeWrappedLength+k)<rt.ROPE_MIN_LENGTH)continue;let X=(r.x-C)/k,G=(r.y-D)/k,Y=(r.z-N)/k,et=(this.x-C)/z,ot=(this.y-D)/z,It=(this.z-N)/z;if((X+et)*R.nx+(G+ot)*R.ny+(Y+It)*R.nz>-.005)continue;let st=k+z;st<S&&st<I+1.5&&(S=st,_={x:C,y:D,z:N,buildingId:u.id,outNx:R.nx,outNy:R.ny,outNz:R.nz,isWrap:!0})}_&&(this.ropeAnchors.push(_),this._recomputeWrappedLength(),this._preserveLengthOnTopologyChange(),this.wrapEventsTotal++,this.events.push({type:"ropeWrap",point:_}))}_recomputeWrappedLength(){let t=0;for(let e=1;e<this.ropeAnchors.length;e++){let i=this.ropeAnchors[e-1],s=this.ropeAnchors[e];t+=Math.hypot(s.x-i.x,s.y-i.y,s.z-i.z)}this.ropeWrappedLength=t}_preserveLengthOnTopologyChange(){let t=this.getActivePivot();if(!t)return;let e=Math.max(rt.ROPE_MIN_LENGTH,this.ropeLength-this.ropeWrappedLength),i=this.x-t.x,s=this.y-t.y,r=this.z-t.z,a=Math.hypot(i,s,r);if(a>=e&&a>1e-6){let o=i/a,l=s/a,c=r/a;this.x=t.x+o*e,this.y=t.y+l*e,this.z=t.z+c*e;let h=Math.hypot(this.vx,this.vy,this.vz),u=this.vx*o+this.vy*l+this.vz*c,d=this.vx-u*o,p=this.vy-u*l,g=this.vz-u*c,x=Math.hypot(d,p,g);if(x>1e-4&&h>1e-4){let m=h/x;this.vx=d*m,this.vy=p*m,this.vz=g*m}this.ropeTaut=!0,this.ropeLengthError=0}else this.ropeTaut=!1,this.ropeLengthError=0}_stepGround(t,e,i,s,r){this.coyoteTimer=rt.COYOTE_TIME,this.airDashCharges=1;let a=Math.hypot(this.vx,this.vz);if(r>.05){let o=Math.max(rt.GROUND_SPEED,a*(1-Math.min(1,t*1.4))),l=i*o,c=s*o,h=l-this.vx,u=c-this.vz,d=Math.hypot(h,u),p=rt.GROUND_ACCEL*t;d<=p?(this.vx=l,this.vz=c):(this.vx+=h/d*p,this.vz+=u/d*p)}else if(a>.01){let o=Math.max(a,4)*rt.GROUND_FRICTION*t,c=Math.max(0,a-o)/a;this.vx*=c,this.vz*=c}else this.vx=0,this.vz=0;this.jumpBufferTimer>0?(this.jumpBufferTimer=0,this.coyoteTimer=0,this.grounded=!1,this.vy=rt.JUMP_SPEED,this.state=j.AIR,this.stateTime=0,this.events.push({type:"jump"})):this.vy-=rt.GRAVITY*t,this.x+=this.vx*t,this.y+=this.vy*t,this.z+=this.vz*t}_stepAir(t,e,i,s,r){if(this.jumpBufferTimer>0&&this.coyoteTimer>0&&(this.jumpBufferTimer=0,this.coyoteTimer=0,this.vy=rt.JUMP_SPEED,this.events.push({type:"jump"})),e.dive&&this.y>rt.PLAYER_HALF_H+3){this.state=j.DIVE,this.stateTime=0,this.events.push({type:"diveStart"}),this._stepDive(t,e,i,s,r);return}if(r>.05){let l=Math.hypot(this.vx,this.vz),c=this.vx*i+this.vz*s,h=Math.max(0,rt.AIR_MAX_STEER_SPEED-c),u=Math.min(h,rt.AIR_ACCEL*t);if(u>0)this.vx+=i*u,this.vz+=s*u;else if(l>2){let p=-(i*(this.vz/l)-s*(this.vx/l))*1.4*t,g=Math.cos(p),x=Math.sin(p),m=this.vx*g-this.vz*x,f=this.vx*x+this.vz*g;this.vx=m,this.vz=f}}this.vy-=rt.GRAVITY*t;let a=Math.hypot(this.vx,this.vy,this.vz);if(a>rt.AIR_DRAG_THRESHOLD){let l=a-rt.AIR_DRAG_THRESHOLD,c=Math.max(.75,1-l*rt.AIR_HIGH_DRAG*t);this.vx*=c,this.vy*=c,this.vz*=c}let o=Math.hypot(this.vx,this.vy,this.vz);if(o>rt.MAX_AIR_SPEED){let l=rt.MAX_AIR_SPEED/o;this.vx*=l,this.vy*=l,this.vz*=l}this.x+=this.vx*t,this.y+=this.vy*t,this.z+=this.vz*t}_stepDive(t,e,i,s,r){if(!e.dive){this.state=j.AIR,this.stateTime=0,this._stepAir(t,e,i,s,r);return}this.vy=Math.max(-rt.DIVE_MAX_FALL,this.vy-rt.GRAVITY*rt.DIVE_GRAVITY_SCALE*t),r>.05&&(this.vx+=i*rt.DIVE_STEER_ACCEL*t,this.vz+=s*rt.DIVE_STEER_ACCEL*t);let a=Math.hypot(this.vx,this.vy,this.vz);if(a>rt.MAX_AIR_SPEED){let o=rt.MAX_AIR_SPEED/a;this.vx*=o,this.vy*=o,this.vz*=o}this.x+=this.vx*t,this.y+=this.vy*t,this.z+=this.vz*t}_stepWallRun(t,e,i,s,r){if(this.wallRunTimer+=t,this.airDashCharges=1,this.jumpBufferTimer>0){this.jumpBufferTimer=0;let v=-this.wallNormalZ,b=this.wallNormalX,y=this.vx*v+this.vz*b,A=y>=0?1:-1,M=v*A,_=b*A,S=Math.max(12,Math.abs(y));this.vx=M*(S+rt.WALL_KICK_FWD)+this.wallNormalX*rt.WALL_KICK_OUT,this.vz=_*(S+rt.WALL_KICK_FWD)+this.wallNormalZ*rt.WALL_KICK_OUT,this.vy=Math.max(rt.WALL_KICK_UP,this.vy+9),this.lastWallBuildingId=this.wallBuildingId,this.wallCooldownTimer=rt.WALL_RUN_COOLDOWN,this.wallBuildingId=-1,this.state=j.AIR,this.stateTime=0,this.events.push({type:"wallKick",nx:this.wallNormalX,nz:this.wallNormalZ}),this.x+=this.vx*t,this.y+=this.vy*t,this.z+=this.vz*t;return}let a=this.city.buildings[this.wallBuildingId],o=rt.PLAYER_RADIUS+.55,l=!1;if(a&&this.wallRunTimer<rt.WALL_RUN_MAX_TIME&&!e.dive){let v=this.x-this.wallNormalX*o,b=this.z-this.wallNormalZ*o,y=v>=a.minX-.15&&v<=a.maxX+.15,A=b>=a.minZ-.15&&b<=a.maxZ+.15,M=this.y>=a.minY+.3&&this.y<=a.maxY+.6;l=y&&A&&M,y&&A&&this.y>a.maxY-.45&&this.vy>0&&(this.vy=Math.max(this.vy,9.5),this.vx-=this.wallNormalX*5,this.vz-=this.wallNormalZ*5,l=!1)}if(!l){this.lastWallBuildingId=this.wallBuildingId,this.wallCooldownTimer=.15,this.wallBuildingId=-1,this.state=e.dive?j.DIVE:j.AIR,this.stateTime=0,this._stepAir(t,e,i,s,r);return}let c=-this.wallNormalZ,h=this.wallNormalX,u=this.vx*c+this.vz*h,d=u>=0?1:-1,p=Math.abs(u);p<rt.WALL_RUN_CRUISE_SPEED&&(p=Math.min(rt.WALL_RUN_CRUISE_SPEED,p+35*t)),this.vx=c*d*p-this.wallNormalX*1.4,this.vz=h*d*p-this.wallNormalZ*1.4,this.vy-=rt.GRAVITY*rt.WALL_RUN_GRAVITY_SCALE*t,this.vy<-5.5&&(this.vy=-5.5);let g=c*d,m=-(h*d),f=g;this.wallSide=this.wallNormalX*m+this.wallNormalZ*f<0?1:-1,this.x+=this.vx*t,this.y+=this.vy*t,this.z+=this.vz*t}_stepAirDash(t,e){this.dashTimer-=t,this.x+=this.vx*t,this.y+=this.vy*t,this.z+=this.vz*t,this.dashTimer<=0&&(this.state=e.dive?j.DIVE:j.AIR,this.stateTime=0)}_stepRoll(t,e,i,s){if(this.rollTimer-=t,this.coyoteTimer=rt.COYOTE_TIME,this.airDashCharges=1,this.jumpBufferTimer>0){this.jumpBufferTimer=0,this.grounded=!1,this.vy=rt.JUMP_SPEED*1.08,this.state=j.AIR,this.stateTime=0,this.events.push({type:"jump"}),this.x+=this.vx*t,this.y+=this.vy*t,this.z+=this.vz*t;return}if(Math.hypot(this.vx,this.vz)<rt.ROLL_MIN_SPEED)this.vx=this.rollDirX*rt.ROLL_MIN_SPEED,this.vz=this.rollDirZ*rt.ROLL_MIN_SPEED;else{let a=1-.65*t;this.vx*=a,this.vz*=a}Math.hypot(i,s)>.2&&(this.vx+=i*14*t,this.vz+=s*14*t),this.vy-=rt.GRAVITY*t,this.x+=this.vx*t,this.y+=this.vy*t,this.z+=this.vz*t,this.rollTimer<=0&&(this.state=this.grounded?j.GROUND:j.AIR,this.stateTime=0)}_resolveCollisions(t){let e=rt.PLAYER_RADIUS,i=rt.PLAYER_HALF_H-e,s=!1,r=null,a=!1,o=0,l=0,c=0;for(let h=0;h<5;h++){let u=!1,d=this.city.queryXZ(this.x-e-.25,this.x+e+.25,this.z-e-.25,this.z+e+.25,Au);for(let g=0;g<d.length;g++){let x=d[g],m=this.y-i,f=this.y+i;if(f<x.minY-e||m>x.maxY+e)continue;let v=Math.max(x.minY,Math.min(x.maxY,this.y)),b=Math.max(m,Math.min(f,v)),y=Math.max(x.minY,Math.min(x.maxY,b)),A=Math.max(x.minX,Math.min(x.maxX,this.x)),M=Math.max(x.minZ,Math.min(x.maxZ,this.z)),_=this.x-A,S=b-y,I=this.z-M,w=_*_+S*S+I*I;if(w>=e*e)continue;a=!0;let R=0,P=0,C=0,D=0;if(w>1e-10){let k=Math.sqrt(w);R=_/k,P=S/k,C=I/k,D=e-k}else{let k=Math.abs(this.x-x.minX),z=Math.abs(x.maxX-this.x),X=Math.abs(this.z-x.minZ),G=Math.abs(x.maxZ-this.z),Y=Math.abs(x.maxY-m),et=x.minY>.1?Math.abs(f-x.minY):1e9,ot=Math.min(k,z,X,G,Y,et);ot===Y?(P=1,D=Y+e):ot===et?(P=-1,D=et+e):ot===k?(R=-1,D=k+e):ot===z?(R=1,D=z+e):ot===X?(C=-1,D=X+e):(C=1,D=G+e)}let N=D+.001;if(this.x+=R*N,this.y+=P*N,this.z+=C*N,u=!0,o=R,l=P,c=C,P>.65?(s=!0,this.groundY=x.maxY):Math.abs(P)<.35&&x.maxY-x.minY>=8&&(r={nx:R,nz:C,building:x}),t){let k=this.vx*R+this.vy*P+this.vz*C;k<0&&(this.vx-=k*R,this.vy-=k*P,this.vz-=k*C)}}this.y<rt.PLAYER_HALF_H&&(this.y=rt.PLAYER_HALF_H,s=!0,this.groundY=0,u=!0,t&&this.vy<0&&(this.vy=0));let p=this.city.halfSize-6;if(this.x<-p?(this.x=-p,this.vx<0&&(this.vx=0),u=!0):this.x>p&&(this.x=p,this.vx>0&&(this.vx=0),u=!0),this.z<-p?(this.z=-p,this.vz<0&&(this.vz=0),u=!0):this.z>p&&(this.z=p,this.vz>0&&(this.vz=0),u=!0),!u)break}return{hitGround:s,hitWall:r,hadBuildingContact:a,lastWallNx:o,lastWallNy:l,lastWallNz:c}}_handleContacts(t,e,i,s,r,a){let o=this.grounded;if(this.grounded=t.hitGround,t.hitGround&&!o){let l=Math.max(0,-e);if(this.landingImpact=l,this.airDashCharges=1,this.state===j.SWING)Math.hypot(this.vx,this.vz)<4&&(this.detachRope(!0),this.state=j.GROUND,this.stateTime=0);else if(this.state===j.DIVE||l>=rt.ROLL_MIN_IMPACT_VY||i.dive&&Math.hypot(this.vx,this.vz)>4.5){let h=Math.hypot(this.vx,this.vz);h>.8?(this.rollDirX=this.vx/h,this.rollDirZ=this.vz/h):a>.1?(this.rollDirX=s/a,this.rollDirZ=r/a):(this.rollDirX=-Math.sin(this.facingYaw),this.rollDirZ=-Math.cos(this.facingYaw));let u=Math.max(rt.ROLL_MIN_SPEED,h+l*rt.ROLL_DIVE_CONVERT);this.vx=this.rollDirX*u,this.vz=this.rollDirZ*u,this.state=j.ROLL,this.stateTime=0,this.rollTimer=rt.ROLL_DURATION,this.events.push({type:"rollStart",impact:l,speed:u})}else this.state=j.GROUND,this.stateTime=0,this.events.push({type:"land",impact:l})}else!t.hitGround&&o&&this.state===j.GROUND&&(this.state=j.AIR,this.stateTime=0);if(t.hitWall&&!this.grounded&&!i.passiveSwingOnly&&this.state!==j.WALL_RUN&&this.state!==j.SWING){let l=t.hitWall.building;if((this.wallCooldownTimer<=0||l.id!==this.lastWallBuildingId)&&!i.dive){let h=-t.hitWall.nz,u=t.hitWall.nx,d=Math.abs(this.vx*h+this.vz*u),p=Math.hypot(this.vx,this.vz);(d>=rt.WALL_RUN_MIN_SPEED||p>=6&&a>.2)&&(this.state=j.WALL_RUN,this.stateTime=0,this.wallRunTimer=0,this.wallNormalX=t.hitWall.nx,this.wallNormalZ=t.hitWall.nz,this.wallBuildingId=l.id,this.airDashCharges=1,this.vy=Math.max(this.vy*.65,3.2),this.events.push({type:"wallRunStart",buildingId:l.id}))}}}_reconcileRopeAfterCollision(t){let e=this.getActivePivot();if(!e)return;let i=Math.max(rt.ROPE_MIN_LENGTH,this.ropeLength-this.ropeWrappedLength),s=this.x-e.x,r=this.y-e.y,a=this.z-e.z,o=Math.hypot(s,r,a);if(t.hadBuildingContact&&Math.abs(o-i)>.004){let l=-(s/Math.max(1e-6,o))*t.lastWallNx-r/Math.max(1e-6,o)*t.lastWallNy-a/Math.max(1e-6,o)*t.lastWallNz;if(o>i&&l<-.05)this.ropeLength=this.ropeWrappedLength+o,this.ropeLengthError=0;else if(o>i){let c=i/o;this.x=e.x+s*c,this.y=e.y+r*c,this.z=e.z+a*c,this._resolveCollisions(!0);let h=Math.hypot(this.x-e.x,this.y-e.y,this.z-e.z);Math.abs(h-i)>.005&&(this.ropeLength=this.ropeWrappedLength+h),this.ropeLengthError=Math.abs(this.ropeWrappedLength+h-this.ropeLength)}else this.ropeLengthError=0}else this.ropeTaut&&(this.ropeLengthError=Math.abs(this.ropeWrappedLength+o-this.ropeLength))}_updateTelemetry(){let t=this.vx*this.vx+this.vy*this.vy+this.vz*this.vz;this.speed=Math.sqrt(t),this.kineticEnergy=.5*t,this.potentialEnergy=rt.GRAVITY*this.y,this.totalEnergy=this.kineticEnergy+this.potentialEnergy}}});function Ru(n){for(let t=n.length-1;t>=0;--t)if(n[t]>=65535)return!0;return!1}function Iu(n){return ArrayBuffer.isView(n)&&!(n instanceof DataView)}function _s(n){return document.createElementNS("http://www.w3.org/1999/xhtml",n)}function mh(){let n=_s("canvas");return n.style.display="block",n}function bl(...n){let t="THREE."+n.shift();qn?qn("log",t,...n):console.log(t,...n)}function gh(n){let t=n[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=n[1];e&&e.isStackTrace?n[0]+=" "+e.getLocation():n[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return n}function Ot(...n){n=gh(n);let t="THREE."+n.shift();if(qn)qn("warn",t,...n);else{let e=n[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...n)}}function Nt(...n){n=gh(n);let t="THREE."+n.shift();if(qn)qn("error",t,...n);else{let e=n[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...n)}}function Ai(...n){let t=n.join(" ");t in cc||(cc[t]=!0,Ot(...n))}function _h(n,t,e){return new Promise(function(i,s){function r(){switch(n.clientWaitSync(t,n.SYNC_FLUSH_COMMANDS_BIT,0)){case n.WAIT_FAILED:s();break;case n.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:i()}}setTimeout(r,e)})}function qs(){let n=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(We[n&255]+We[n>>8&255]+We[n>>16&255]+We[n>>24&255]+"-"+We[t&255]+We[t>>8&255]+"-"+We[t>>16&15|64]+We[t>>24&255]+"-"+We[e&63|128]+We[e>>8&255]+"-"+We[e>>16&255]+We[e>>24&255]+We[i&255]+We[i>>8&255]+We[i>>16&255]+We[i>>24&255]).toLowerCase()}function Qt(n,t,e){return Math.max(t,Math.min(e,n))}function Lu(n,t){return(n%t+t)%t}function So(n,t,e){return(1-e)*n+e*t}function $a(n){return Math.pow(2,Math.floor(Math.log2(n)))}function El(n){switch(n.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Pu(n,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return n;let e=El(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(n/e,-1)}function Du(n,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return n;let e=El(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(n*e)}function Nu(){let n={enabled:!0,workingColorSpace:ms,spaces:{},convert:function(s,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===oe&&(s.r=ki(s.r),s.g=ki(s.g),s.b=ki(s.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===oe&&(s.r=Wn(s.r),s.g=Wn(s.g),s.b=Wn(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===Yi?gs:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],i=[.3127,.329];return n.define({[ms]:{primaries:t,whitePoint:i,transfer:gs,toXYZ:uc,fromXYZ:dc,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:Ye},outputColorSpaceConfig:{drawingBufferColorSpace:Ye}},[Ye]:{primaries:t,whitePoint:i,transfer:oe,toXYZ:uc,fromXYZ:dc,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:Ye}}}),n}function ki(n){return n<.04045?n*.0773993808:Math.pow(n*.9478672986+.0521327014,2.4)}function Wn(n){return n<.0031308?n*12.92:1.055*Math.pow(n,.41666)-.055}function To(n){return typeof HTMLImageElement<"u"&&n instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&n instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&n instanceof ImageBitmap?Hr.getDataURL(n):n.data?{data:Array.from(n.data),width:n.width,height:n.height,type:n.data.constructor.name}:(Ot("Texture: Unable to serialize Texture."),{})}function Io(n,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?n+(t-n)*6*e:e<1/2?t:e<2/3?n+(t-n)*6*(2/3-e):n}function Bo(n,t,e,i,s){for(let r=0,a=n.length-3;r<=a;r+=3){xn.fromArray(n,r);let o=s.x*Math.abs(xn.x)+s.y*Math.abs(xn.y)+s.z*Math.abs(xn.z),l=t.dot(xn),c=e.dot(xn),h=i.dot(xn);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}function Ku(n,t,e,i,s,r,a,o){let l;if(t.side===Be?l=i.intersectTriangle(a,r,s,!0,o):l=i.intersectTriangle(s,r,a,t.side===on,o),l===null)return null;Sr.copy(o),Sr.applyMatrix4(n.matrixWorld);let c=e.ray.origin.distanceTo(Sr);return c<e.near||c>e.far?null:{distance:c,point:Sr.clone(),object:n}}function br(n,t,e,i,s,r,a,o,l,c){n.getVertexAttribute("position",o,mr),n.getVertexAttribute("position",l,gr),n.getVertexAttribute("position",c,_r);let h=Ku(n,t,e,i,mr,gr,_r,Ac);if(h){let u=new O;Ms.getBarycoord(Ac,mr,gr,_r,u),s&&(n.getVertexAttribute("uv",o,xr),n.getVertexAttribute("uv",l,vr),n.getVertexAttribute("uv",c,yr),h.uv=new kt().addScaledVector(xr,u.x).addScaledVector(vr,u.y).addScaledVector(yr,u.z)),r&&(n.getVertexAttribute("uv1",o,xr),n.getVertexAttribute("uv1",l,vr),n.getVertexAttribute("uv1",c,yr),h.uv1=new kt().addScaledVector(xr,u.x).addScaledVector(vr,u.y).addScaledVector(yr,u.z)),a&&(n.getVertexAttribute("normal",o,bc),n.getVertexAttribute("normal",l,Ec),n.getVertexAttribute("normal",c,Tc),h.normal=new O().addScaledVector(bc,u.x).addScaledVector(Ec,u.y).addScaledVector(Tc,u.z),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let d={a:o,b:l,c,normal:new O,materialIndex:0};Ms.getNormal(mr,gr,_r,d.normal),h.face=d,h.barycoord=u}return h}function wn(n){let t={};for(let e in n){t[e]={};for(let i in n[e]){let s=n[e][i];if(Ic(s))s.isRenderTargetTexture?(Ot("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][i]=null):t[e][i]=s.clone();else if(Array.isArray(s))if(Ic(s[0])){let r=[];for(let a=0,o=s.length;a<o;a++)r[a]=s[a].clone();t[e][i]=r}else t[e][i]=s.slice();else t[e][i]=s}}return t}function Ze(n){let t={};for(let e=0;e<n.length;e++){let i=wn(n[e]);for(let s in i)t[s]=i[s]}return t}function Ic(n){return n&&(n.isColor||n.isMatrix3||n.isMatrix4||n.isVector2||n.isVector3||n.isVector4||n.isTexture||n.isQuaternion)}function td(n){let t=[];for(let e=0;e<n.length;e++)t.push(n[e].clone());return t}function Tl(n){let t=n.getRenderTarget();return t===null?n.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:Kt.workingColorSpace}function Gn(n,t){return!n||n.constructor===t?n:typeof t.BYTES_PER_ELEMENT=="number"?new t(n):Array.prototype.slice.call(n)}function Ar(n){return n!==void 0&&n.inTangents!==void 0&&n.outTangents!==void 0}function Mh(n,t,e,i,s){let r=1-n;return r*r*r*t+3*r*r*n*e+3*r*n*n*i+n*n*n*s}function nd(n,t,e,i,s){let r=1-n;return 3*r*r*(e-t)+6*r*n*(i-e)+3*n*n*(s-i)}function sd(n,t,e,i,s){let r=(n-t)/(s-t);for(let a=0;a<8;a++){let o=Mh(r,t,e,i,s)-n;if(Math.abs(o)<1e-10)break;let l=nd(r,t,e,i,s);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}function Lc(n,t){for(let e=0,i=n.length;e!==i;e+=2)n[e]+=t}function Pc(n,t){for(let e=0,i=n.length;e!==i;e+=2)n[e]*=t}function Rl(n,t,e,i){let s=fd(i);switch(e){case _l:return n*t;case ma:return n*t/s.components*s.byteLength;case ga:return n*t/s.components*s.byteLength;case cn:return n*t*2/s.components*s.byteLength;case _a:return n*t*2/s.components*s.byteLength;case xl:return n*t*3/s.components*s.byteLength;case Mi:return n*t*4/s.components*s.byteLength;case xa:return n*t*4/s.components*s.byteLength;case Gs:case Hs:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*8;case Vs:case Ws:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*16;case ya:case Sa:return Math.max(n,16)*Math.max(t,8)/4;case va:case Ma:return Math.max(n,8)*Math.max(t,8)/2;case ba:case Ea:case Aa:case wa:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*8;case Ta:case Xs:case Ra:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*16;case Ca:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*16;case Ia:return Math.floor((n+4)/5)*Math.floor((t+3)/4)*16;case La:return Math.floor((n+4)/5)*Math.floor((t+4)/5)*16;case Pa:return Math.floor((n+5)/6)*Math.floor((t+4)/5)*16;case Da:return Math.floor((n+5)/6)*Math.floor((t+5)/6)*16;case Na:return Math.floor((n+7)/8)*Math.floor((t+4)/5)*16;case Ua:return Math.floor((n+7)/8)*Math.floor((t+5)/6)*16;case Fa:return Math.floor((n+7)/8)*Math.floor((t+7)/8)*16;case Oa:return Math.floor((n+9)/10)*Math.floor((t+4)/5)*16;case Ba:return Math.floor((n+9)/10)*Math.floor((t+5)/6)*16;case za:return Math.floor((n+9)/10)*Math.floor((t+7)/8)*16;case ka:return Math.floor((n+9)/10)*Math.floor((t+9)/10)*16;case Ga:return Math.floor((n+11)/12)*Math.floor((t+9)/10)*16;case Ha:return Math.floor((n+11)/12)*Math.floor((t+11)/12)*16;case Va:case Wa:case Xa:return Math.ceil(n/4)*Math.ceil(t/4)*16;case Ya:case qa:return Math.ceil(n/4)*Math.ceil(t/4)*8;case Ys:case Za:return Math.ceil(n/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function fd(n){switch(n){case je:case fl:return{byteLength:1,components:1};case is:case pl:case yi:return{byteLength:2,components:1};case fa:case pa:return{byteLength:2,components:4};case vi:case da:case ai:return{byteLength:4,components:1};case ml:case gl:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${n}.`)}var Oc,Qo,Bc,Os,ha,ts,on,Be,ze,bn,es,jo,tl,el,zc,En,kc,Gc,Hc,Vc,Wc,Xc,Yc,qc,il,nl,Zc,Jc,$c,Kc,Qc,jc,th,eh,ih,Pr,Dr,Nr,Xn,Ur,Fr,Or,Br,sl,nh,sh,Li,rl,al,ol,Bs,ll,cl,hl,ul,Xi,ln,zs,ks,Gi,Ti,zr,ye,ua,dl,Ke,rh,Tn,je,fl,pl,is,da,vi,ai,yi,fa,pa,An,ml,gl,_l,xl,Mi,wi,Pi,ma,ga,cn,_a,xa,Gs,Hs,Vs,Ws,va,ya,Ma,Sa,ba,Ea,Ta,Aa,wa,Xs,Ra,Ca,Ia,La,Pa,Da,Na,Ua,Fa,Oa,Ba,za,ka,Ga,Ha,Va,Wa,Xa,Ya,qa,Ys,Za,ps,kr,Ir,Xo,Yo,qo,Zo,ah,Ja,oh,Yi,Ye,ms,gs,oe,Lr,lh,ch,hh,uh,vl,dh,fh,yl,Ml,ph,Sl,li,Yn,Cu,cc,qn,xh,Ri,We,Mo,Gr,Cl,kt,qe,Il,O,bo,hc,Ll,Bt,Eo,uc,dc,Kt,In,Hr,Uu,Zn,Fu,Ao,Qe,Pl,pe,Vr,si,xs,Wr,ca,le,Ln,pi,Ou,Bu,Ji,sr,ei,fc,pc,Hi,vs,zu,mc,Pn,Ui,rr,ls,ku,Gu,gc,_c,xc,vc,Hu,Dn,wo,Ro,Co,Re,Ue,Vu,Jn,vh,mi,gn,zt,Xe,ys,$n,gi,Fi,Lo,Oi,Nn,Un,yc,Po,Do,No,Uo,Fo,Oo,Ms,Ci,Bi,_i,ar,Fn,On,Bn,$i,Ki,_n,cs,or,lr,xn,Wu,Ae,cr,Xu,ni,Ss,bs,ne,Yu,hs,zo,ji,qu,oi,ko,zn,ii,us,bi,hr,ur,Fe,Go,Zu,Ju,xi,$u,tn,zi,Ho,dr,fr,Xr,Oe,Mc,vn,pr,Sc,mr,gr,_r,bc,Ec,Tc,xr,vr,yr,Vo,Mr,Ac,Sr,Gt,Es,Ts,kn,wc,Er,Rc,Qu,ds,fs,Ii,yn,ju,Tr,en,Cc,Yr,As,Kn,Vi,ws,Rs,Ce,Mn,Qn,ci,qr,Cs,Wi,Is,nn,Sn,yh,ed,id,hi,Zr,Ee,Jr,$r,sn,Kr,Qr,jr,ta,ri,rn,ea,ia,na,Ls,an,sa,ra,Sh,aa,Ps,Ds,Wo,Dc,Nc,oa,wr,Rr,Ei,Ns,Qi,Uc,Fc,$e,Us,Jo,Fs,Hn,Vn,jn,la,Al,rd,wl,ad,od,ld,cd,hd,ud,dd,Cr,$o,ge,Ag,Dl,Ko,Nl=He(()=>{Oc=0,Qo=1,Bc=2,Os=1,ha=2,ts=3,on=0,Be=1,ze=2,bn=0,es=1,jo=2,tl=3,el=4,zc=5,En=100,kc=101,Gc=102,Hc=103,Vc=104,Wc=200,Xc=201,Yc=202,qc=203,il=204,nl=205,Zc=206,Jc=207,$c=208,Kc=209,Qc=210,jc=211,th=212,eh=213,ih=214,Pr=0,Dr=1,Nr=2,Xn=3,Ur=4,Fr=5,Or=6,Br=7,sl=0,nh=1,sh=2,Li=0,rl=1,al=2,ol=3,Bs=4,ll=5,cl=6,hl=7,ul=300,Xi=301,ln=302,zs=303,ks=304,Gi=1e3,Ti=1001,zr=1002,ye=1003,ua=1004,dl=1005,Ke=1006,rh=1007,Tn=1008,je=1009,fl=1010,pl=1011,is=1012,da=1013,vi=1014,ai=1015,yi=1016,fa=1017,pa=1018,An=1020,ml=35902,gl=35899,_l=1021,xl=1022,Mi=1023,wi=1026,Pi=1027,ma=1028,ga=1029,cn=1030,_a=1031,xa=1033,Gs=33776,Hs=33777,Vs=33778,Ws=33779,va=35840,ya=35841,Ma=35842,Sa=35843,ba=36196,Ea=37492,Ta=37496,Aa=37488,wa=37489,Xs=37490,Ra=37491,Ca=37808,Ia=37809,La=37810,Pa=37811,Da=37812,Na=37813,Ua=37814,Fa=37815,Oa=37816,Ba=37817,za=37818,ka=37819,Ga=37820,Ha=37821,Va=36492,Wa=36494,Xa=36495,Ya=36283,qa=36284,Ys=36285,Za=36286,ps=2300,kr=2301,Ir=2302,Xo=2303,Yo=2400,qo=2401,Zo=2402,ah=3200,Ja=0,oh=1,Yi="",Ye="srgb",ms="srgb-linear",gs="linear",oe="srgb",Lr=7680,lh=519,ch=512,hh=513,uh=514,vl=515,dh=516,fh=517,yl=518,Ml=519,ph=35044,Sl="300 es",li=2e3,Yn=2001;Cu={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(Cu.Float16Array=Float16Array);cc={},qn=null;xh={[Pr]:Pr,[Nr]:Or,[Ur]:Ur,[Xn]:Fr,[Dr]:Dr,[Or]:Nr,[Br]:Br,[Fr]:Xn},Ri=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[t]===void 0&&(i[t]=[]),i[t].indexOf(e)===-1&&i[t].push(e)}hasEventListener(t,e){let i=this._listeners;return i===void 0?!1:i[t]!==void 0&&i[t].indexOf(e)!==-1}removeEventListener(t,e){let i=this._listeners;if(i===void 0)return;let s=i[t];if(s!==void 0){let r=s.indexOf(e);r!==-1&&s.splice(r,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let i=e[t.type];if(i!==void 0){t.target=this;let s=i.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,t);t.target=null}}},We=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],Mo=Math.PI/180,Gr=180/Math.PI;Cl=class Cl{constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,i=this.y,s=t.elements;return this.x=s[0]*e+s[3]*i+s[6],this.y=s[1]*e+s[4]*i+s[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=Qt(this.x,t.x,e.x),this.y=Qt(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=Qt(this.x,t,e),this.y=Qt(this.y,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Qt(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(Qt(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y;return e*e+i*i}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let i=Math.cos(e),s=Math.sin(e),r=this.x-t.x,a=this.y-t.y;return this.x=r*i-a*s+t.x,this.y=r*s+a*i+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};Cl.prototype.isVector2=!0;kt=Cl,qe=class{constructor(t=0,e=0,i=0,s=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=i,this._w=s}static slerpFlat(t,e,i,s,r,a,o){let l=i[s+0],c=i[s+1],h=i[s+2],u=i[s+3],d=r[a+0],p=r[a+1],g=r[a+2],x=r[a+3];if(u!==x||l!==d||c!==p||h!==g){let m=l*d+c*p+h*g+u*x;m<0&&(d=-d,p=-p,g=-g,x=-x,m=-m);let f=1-o;if(m<.9995){let v=Math.acos(m),b=Math.sin(v);f=Math.sin(f*v)/b,o=Math.sin(o*v)/b,l=l*f+d*o,c=c*f+p*o,h=h*f+g*o,u=u*f+x*o}else{l=l*f+d*o,c=c*f+p*o,h=h*f+g*o,u=u*f+x*o;let v=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=v,c*=v,h*=v,u*=v}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=u}static multiplyQuaternionsFlat(t,e,i,s,r,a){let o=i[s],l=i[s+1],c=i[s+2],h=i[s+3],u=r[a],d=r[a+1],p=r[a+2],g=r[a+3];return t[e]=o*g+h*u+l*p-c*d,t[e+1]=l*g+h*d+c*u-o*p,t[e+2]=c*g+h*p+o*d-l*u,t[e+3]=h*g-o*u-l*d-c*p,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,i,s){return this._x=t,this._y=e,this._z=i,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let i=t._x,s=t._y,r=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(i/2),h=o(s/2),u=o(r/2),d=l(i/2),p=l(s/2),g=l(r/2);switch(a){case"XYZ":this._x=d*h*u+c*p*g,this._y=c*p*u-d*h*g,this._z=c*h*g+d*p*u,this._w=c*h*u-d*p*g;break;case"YXZ":this._x=d*h*u+c*p*g,this._y=c*p*u-d*h*g,this._z=c*h*g-d*p*u,this._w=c*h*u+d*p*g;break;case"ZXY":this._x=d*h*u-c*p*g,this._y=c*p*u+d*h*g,this._z=c*h*g+d*p*u,this._w=c*h*u-d*p*g;break;case"ZYX":this._x=d*h*u-c*p*g,this._y=c*p*u+d*h*g,this._z=c*h*g-d*p*u,this._w=c*h*u+d*p*g;break;case"YZX":this._x=d*h*u+c*p*g,this._y=c*p*u+d*h*g,this._z=c*h*g-d*p*u,this._w=c*h*u-d*p*g;break;case"XZY":this._x=d*h*u-c*p*g,this._y=c*p*u-d*h*g,this._z=c*h*g+d*p*u,this._w=c*h*u+d*p*g;break;default:Ot("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let i=e/2,s=Math.sin(i);return this._x=t.x*s,this._y=t.y*s,this._z=t.z*s,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,i=e[0],s=e[4],r=e[8],a=e[1],o=e[5],l=e[9],c=e[2],h=e[6],u=e[10],d=i+o+u;if(d>0){let p=.5/Math.sqrt(d+1);this._w=.25/p,this._x=(h-l)*p,this._y=(r-c)*p,this._z=(a-s)*p}else if(i>o&&i>u){let p=2*Math.sqrt(1+i-o-u);this._w=(h-l)/p,this._x=.25*p,this._y=(s+a)/p,this._z=(r+c)/p}else if(o>u){let p=2*Math.sqrt(1+o-i-u);this._w=(r-c)/p,this._x=(s+a)/p,this._y=.25*p,this._z=(l+h)/p}else{let p=2*Math.sqrt(1+u-i-o);this._w=(a-s)/p,this._x=(r+c)/p,this._y=(l+h)/p,this._z=.25*p}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let i=t.dot(e)+1;return i<1e-8?(i=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=i):(this._x=0,this._y=-t.z,this._z=t.y,this._w=i)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=i),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(Qt(this.dot(t),-1,1)))}rotateTowards(t,e){let i=this.angleTo(t);if(i===0)return this;let s=Math.min(1,e/i);return this.slerp(t,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let i=t._x,s=t._y,r=t._z,a=t._w,o=e._x,l=e._y,c=e._z,h=e._w;return this._x=i*h+a*o+s*c-r*l,this._y=s*h+a*l+r*o-i*c,this._z=r*h+a*c+i*l-s*o,this._w=a*h-i*o-s*l-r*c,this._onChangeCallback(),this}slerp(t,e){let i=t._x,s=t._y,r=t._z,a=t._w,o=this.dot(t);o<0&&(i=-i,s=-s,r=-r,a=-a,o=-o);let l=1-e;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+i*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this._onChangeCallback()}else this._x=this._x*l+i*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this.normalize();return this}slerpQuaternions(t,e,i){return this.copy(t).slerp(e,i)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),i=Math.random(),s=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(s*Math.sin(t),s*Math.cos(t),r*Math.sin(e),r*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},Il=class Il{constructor(t=0,e=0,i=0){this.x=t,this.y=e,this.z=i}set(t,e,i){return i===void 0&&(i=this.z),this.x=t,this.y=e,this.z=i,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(hc.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(hc.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,i=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[3]*i+r[6]*s,this.y=r[1]*e+r[4]*i+r[7]*s,this.z=r[2]*e+r[5]*i+r[8]*s,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,i=this.y,s=this.z,r=t.elements,a=1/(r[3]*e+r[7]*i+r[11]*s+r[15]);return this.x=(r[0]*e+r[4]*i+r[8]*s+r[12])*a,this.y=(r[1]*e+r[5]*i+r[9]*s+r[13])*a,this.z=(r[2]*e+r[6]*i+r[10]*s+r[14])*a,this}applyQuaternion(t){let e=this.x,i=this.y,s=this.z,r=t.x,a=t.y,o=t.z,l=t.w,c=2*(a*s-o*i),h=2*(o*e-r*s),u=2*(r*i-a*e);return this.x=e+l*c+a*u-o*h,this.y=i+l*h+o*c-r*u,this.z=s+l*u+r*h-a*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,i=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[4]*i+r[8]*s,this.y=r[1]*e+r[5]*i+r[9]*s,this.z=r[2]*e+r[6]*i+r[10]*s,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=Qt(this.x,t.x,e.x),this.y=Qt(this.y,t.y,e.y),this.z=Qt(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=Qt(this.x,t,e),this.y=Qt(this.y,t,e),this.z=Qt(this.z,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Qt(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let i=t.x,s=t.y,r=t.z,a=e.x,o=e.y,l=e.z;return this.x=s*l-r*o,this.y=r*a-i*l,this.z=i*o-s*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let i=t.dot(this)/e;return this.copy(t).multiplyScalar(i)}projectOnPlane(t){return bo.copy(this).projectOnVector(t),this.sub(bo)}reflect(t){return this.sub(bo.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(Qt(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y,s=this.z-t.z;return e*e+i*i+s*s}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,i){let s=Math.sin(e)*t;return this.x=s*Math.sin(i),this.y=Math.cos(e)*t,this.z=s*Math.cos(i),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,i){return this.x=t*Math.sin(e),this.y=i,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),i=this.setFromMatrixColumn(t,1).length(),s=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=i,this.z=s,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,i=Math.sqrt(1-e*e);return this.x=i*Math.cos(t),this.y=e,this.z=i*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};Il.prototype.isVector3=!0;O=Il,bo=new O,hc=new qe,Ll=class Ll{constructor(t,e,i,s,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,i,s,r,a,o,l,c)}set(t,e,i,s,r,a,o,l,c){let h=this.elements;return h[0]=t,h[1]=s,h[2]=o,h[3]=e,h[4]=r,h[5]=l,h[6]=i,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],this}extractBasis(t,e,i){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,s=e.elements,r=this.elements,a=i[0],o=i[3],l=i[6],c=i[1],h=i[4],u=i[7],d=i[2],p=i[5],g=i[8],x=s[0],m=s[3],f=s[6],v=s[1],b=s[4],y=s[7],A=s[2],M=s[5],_=s[8];return r[0]=a*x+o*v+l*A,r[3]=a*m+o*b+l*M,r[6]=a*f+o*y+l*_,r[1]=c*x+h*v+u*A,r[4]=c*m+h*b+u*M,r[7]=c*f+h*y+u*_,r[2]=d*x+p*v+g*A,r[5]=d*m+p*b+g*M,r[8]=d*f+p*y+g*_,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8];return e*a*h-e*o*c-i*r*h+i*o*l+s*r*c-s*a*l}invert(){let t=this.elements,e=t[0],i=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],u=h*a-o*c,d=o*l-h*r,p=c*r-a*l,g=e*u+i*d+s*p;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/g;return t[0]=u*x,t[1]=(s*c-h*i)*x,t[2]=(o*i-s*a)*x,t[3]=d*x,t[4]=(h*e-s*l)*x,t[5]=(s*r-o*e)*x,t[6]=p*x,t[7]=(i*l-c*e)*x,t[8]=(a*e-i*r)*x,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,i,s,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(i*l,i*c,-i*(l*a+c*o)+a+t,-s*c,s*l,-s*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return Ai("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Eo.makeScale(t,e)),this}rotate(t){return Ai("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Eo.makeRotation(-t)),this}translate(t,e){return Ai("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Eo.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,i,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,i=t.elements;for(let s=0;s<9;s++)if(e[s]!==i[s])return!1;return!0}fromArray(t,e=0){for(let i=0;i<9;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t}clone(){return new this.constructor().fromArray(this.elements)}};Ll.prototype.isMatrix3=!0;Bt=Ll,Eo=new Bt,uc=new Bt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),dc=new Bt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);Kt=Nu();Hr=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let i;if(t instanceof HTMLCanvasElement)i=t;else{In===void 0&&(In=_s("canvas")),In.width=t.width,In.height=t.height;let s=In.getContext("2d");t instanceof ImageData?s.putImageData(t,0,0):s.drawImage(t,0,0,t.width,t.height),i=In}return i.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=_s("canvas");e.width=t.width,e.height=t.height;let i=e.getContext("2d");i.drawImage(t,0,0,t.width,t.height);let s=i.getImageData(0,0,t.width,t.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=ki(r[a]/255)*255;return i.putImageData(s,0,0),e}else if(t.data){let e=t.data.slice(0);for(let i=0;i<e.length;i++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[i]=Math.floor(ki(e[i]/255)*255):e[i]=ki(e[i]);return{data:e,width:t.width,height:t.height}}else return Ot("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},Uu=0,Zn=class{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Uu++}),this.uuid=qs(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width||0,e.height||0,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let i={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(To(s[a].image)):r.push(To(s[a]))}else r=To(s);i.url=r}return e||(t.images[this.uuid]=i),i}};Fu=0,Ao=new O,Qe=class n extends Ri{constructor(t=n.DEFAULT_IMAGE,e=n.DEFAULT_MAPPING,i=Ti,s=Ti,r=Ke,a=Tn,o=Mi,l=je,c=n.DEFAULT_ANISOTROPY,h=Yi){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Fu++}),this.uuid=qs(),this.name="",this.source=new Zn(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=i,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new kt(0,0),this.repeat=new kt(1,1),this.center=new kt(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Bt,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Ao).x}get height(){return this.source.getSize(Ao).y}get depth(){return this.source.getSize(Ao).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let i=t[e];if(i===void 0){Ot(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){Ot(`Texture.setValues(): property '${e}' does not exist.`);continue}s&&i&&s.isVector2&&i.isVector2||s&&i&&s.isVector3&&i.isVector3||s&&i&&s.isMatrix3&&i.isMatrix3?s.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),e||(t.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==ul)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case Gi:t.x=t.x-Math.floor(t.x);break;case Ti:t.x=t.x<0?0:1;break;case zr:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case Gi:t.y=t.y-Math.floor(t.y);break;case Ti:t.y=t.y<0?0:1;break;case zr:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};Qe.DEFAULT_IMAGE=null;Qe.DEFAULT_MAPPING=ul;Qe.DEFAULT_ANISOTROPY=1;Pl=class Pl{constructor(t=0,e=0,i=0,s=1){this.x=t,this.y=e,this.z=i,this.w=s}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,i,s){return this.x=t,this.y=e,this.z=i,this.w=s,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,i=this.y,s=this.z,r=this.w,a=t.elements;return this.x=a[0]*e+a[4]*i+a[8]*s+a[12]*r,this.y=a[1]*e+a[5]*i+a[9]*s+a[13]*r,this.z=a[2]*e+a[6]*i+a[10]*s+a[14]*r,this.w=a[3]*e+a[7]*i+a[11]*s+a[15]*r,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){let e=Qt(t.w,-1,1);this.w=2*Math.acos(e);let i=Math.sqrt(1-e*e);return i<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/i,this.y=t.y/i,this.z=t.z/i),this}setAxisAngleFromRotationMatrix(t){let e,i,s,r,l=t.elements,c=l[0],h=l[4],u=l[8],d=l[1],p=l[5],g=l[9],x=l[2],m=l[6],f=l[10];if(Math.abs(h-d)<.01&&Math.abs(u-x)<.01&&Math.abs(g-m)<.01){if(Math.abs(h+d)<.1&&Math.abs(u+x)<.1&&Math.abs(g+m)<.1&&Math.abs(c+p+f-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let b=(c+1)/2,y=(p+1)/2,A=(f+1)/2,M=(h+d)/4,_=(u+x)/4,S=(g+m)/4;return b>y&&b>A?b<.01?(i=0,s=.707106781,r=.707106781):(i=Math.sqrt(b),s=M/i,r=_/i):y>A?y<.01?(i=.707106781,s=0,r=.707106781):(s=Math.sqrt(y),i=M/s,r=S/s):A<.01?(i=.707106781,s=.707106781,r=0):(r=Math.sqrt(A),i=_/r,s=S/r),this.set(i,s,r,e),this}let v=Math.sqrt((m-g)*(m-g)+(u-x)*(u-x)+(d-h)*(d-h));return Math.abs(v)<.001&&(v=1),this.x=(m-g)/v,this.y=(u-x)/v,this.z=(d-h)/v,this.w=Math.acos((c+p+f-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=Qt(this.x,t.x,e.x),this.y=Qt(this.y,t.y,e.y),this.z=Qt(this.z,t.z,e.z),this.w=Qt(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=Qt(this.x,t,e),this.y=Qt(this.y,t,e),this.z=Qt(this.z,t,e),this.w=Qt(this.w,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Qt(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this.w=t.w+(e.w-t.w)*i,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};Pl.prototype.isVector4=!0;pe=Pl,Vr=class extends Ri{constructor(t=1,e=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Ke,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},i),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=i.depth,this.scissor=new pe(0,0,t,e),this.scissorTest=!1,this.viewport=new pe(0,0,t,e),this.textures=[];let s=i.count;for(let r=0;r<s;r++)this.textures[r]=new Qe({width:t,height:e,depth:i.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveColorBuffer=i.resolveColorBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this.storeMultisampledColorBuffer=i.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=i.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=i.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview,this.useArrayDepthTexture=i.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:Ke,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.mipmapsAutoUpdate!==void 0&&(e.mipmapsAutoUpdate=t.mipmapsAutoUpdate),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,i=1){if(this.width!==t||this.height!==e||this.depth!==i){this.width=t,this.height=e,this.depth=i;for(let r=0,a=this.textures.length;r<a;r++){let o=this.textures[r],l=o.images?o.images[0]:o.image;l.width=t,l.height=e,l.depth=i,o.isData3DTexture!==!0&&(o.isArrayTexture=l.depth>1)}let s=this._depthTexture;this.textures.length===0&&s!==null&&s.renderTarget===this&&(s.image.width=t,s.image.height=e,s.image.depth=i),this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,i=t.textures.length;e<i;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let s=Object.assign({},t.textures[e].image);this.textures[e].source=new Zn(s)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){let e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;else this.depthTexture=null;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},si=class extends Vr{constructor(t=1,e=1,i={}){super(t,e,i),this.isWebGLRenderTarget=!0}},xs=class extends Qe{constructor(t=null,e=1,i=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:i,depth:s},this.magFilter=ye,this.minFilter=ye,this.wrapR=Ti,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}},Wr=class extends Qe{constructor(t=null,e=1,i=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:i,depth:s},this.magFilter=ye,this.minFilter=ye,this.wrapR=Ti,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}},ca=class ca{constructor(t,e,i,s,r,a,o,l,c,h,u,d,p,g,x,m){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,i,s,r,a,o,l,c,h,u,d,p,g,x,m)}set(t,e,i,s,r,a,o,l,c,h,u,d,p,g,x,m){let f=this.elements;return f[0]=t,f[4]=e,f[8]=i,f[12]=s,f[1]=r,f[5]=a,f[9]=o,f[13]=l,f[2]=c,f[6]=h,f[10]=u,f[14]=d,f[3]=p,f[7]=g,f[11]=x,f[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new ca().fromArray(this.elements)}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],e[9]=i[9],e[10]=i[10],e[11]=i[11],e[12]=i[12],e[13]=i[13],e[14]=i[14],e[15]=i[15],this}copyPosition(t){let e=this.elements,i=t.elements;return e[12]=i[12],e[13]=i[13],e[14]=i[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,i){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),i.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(t,e,i){return this.set(t.x,e.x,i.x,0,t.y,e.y,i.y,0,t.z,e.z,i.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,i=t.elements,s=1/Ln.setFromMatrixColumn(t,0).length(),r=1/Ln.setFromMatrixColumn(t,1).length(),a=1/Ln.setFromMatrixColumn(t,2).length();return e[0]=i[0]*s,e[1]=i[1]*s,e[2]=i[2]*s,e[3]=0,e[4]=i[4]*r,e[5]=i[5]*r,e[6]=i[6]*r,e[7]=0,e[8]=i[8]*a,e[9]=i[9]*a,e[10]=i[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,i=t.x,s=t.y,r=t.z,a=Math.cos(i),o=Math.sin(i),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),u=Math.sin(r);if(t.order==="XYZ"){let d=a*h,p=a*u,g=o*h,x=o*u;e[0]=l*h,e[4]=-l*u,e[8]=c,e[1]=p+g*c,e[5]=d-x*c,e[9]=-o*l,e[2]=x-d*c,e[6]=g+p*c,e[10]=a*l}else if(t.order==="YXZ"){let d=l*h,p=l*u,g=c*h,x=c*u;e[0]=d+x*o,e[4]=g*o-p,e[8]=a*c,e[1]=a*u,e[5]=a*h,e[9]=-o,e[2]=p*o-g,e[6]=x+d*o,e[10]=a*l}else if(t.order==="ZXY"){let d=l*h,p=l*u,g=c*h,x=c*u;e[0]=d-x*o,e[4]=-a*u,e[8]=g+p*o,e[1]=p+g*o,e[5]=a*h,e[9]=x-d*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){let d=a*h,p=a*u,g=o*h,x=o*u;e[0]=l*h,e[4]=g*c-p,e[8]=d*c+x,e[1]=l*u,e[5]=x*c+d,e[9]=p*c-g,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){let d=a*l,p=a*c,g=o*l,x=o*c;e[0]=l*h,e[4]=x-d*u,e[8]=g*u+p,e[1]=u,e[5]=a*h,e[9]=-o*h,e[2]=-c*h,e[6]=p*u+g,e[10]=d-x*u}else if(t.order==="XZY"){let d=a*l,p=a*c,g=o*l,x=o*c;e[0]=l*h,e[4]=-u,e[8]=c*h,e[1]=d*u+x,e[5]=a*h,e[9]=p*u-g,e[2]=g*u-p,e[6]=o*h,e[10]=x*u+d}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(Ou,t,Bu)}lookAt(t,e,i){let s=this.elements;return ei.subVectors(t,e),ei.lengthSq()===0&&(ei.z=1),ei.normalize(),Ji.crossVectors(i,ei),Ji.lengthSq()===0&&(Math.abs(i.z)===1?ei.x+=1e-4:ei.z+=1e-4,ei.normalize(),Ji.crossVectors(i,ei)),Ji.normalize(),sr.crossVectors(ei,Ji),s[0]=Ji.x,s[4]=sr.x,s[8]=ei.x,s[1]=Ji.y,s[5]=sr.y,s[9]=ei.y,s[2]=Ji.z,s[6]=sr.z,s[10]=ei.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,s=e.elements,r=this.elements,a=i[0],o=i[4],l=i[8],c=i[12],h=i[1],u=i[5],d=i[9],p=i[13],g=i[2],x=i[6],m=i[10],f=i[14],v=i[3],b=i[7],y=i[11],A=i[15],M=s[0],_=s[4],S=s[8],I=s[12],w=s[1],R=s[5],P=s[9],C=s[13],D=s[2],N=s[6],k=s[10],z=s[14],X=s[3],G=s[7],Y=s[11],et=s[15];return r[0]=a*M+o*w+l*D+c*X,r[4]=a*_+o*R+l*N+c*G,r[8]=a*S+o*P+l*k+c*Y,r[12]=a*I+o*C+l*z+c*et,r[1]=h*M+u*w+d*D+p*X,r[5]=h*_+u*R+d*N+p*G,r[9]=h*S+u*P+d*k+p*Y,r[13]=h*I+u*C+d*z+p*et,r[2]=g*M+x*w+m*D+f*X,r[6]=g*_+x*R+m*N+f*G,r[10]=g*S+x*P+m*k+f*Y,r[14]=g*I+x*C+m*z+f*et,r[3]=v*M+b*w+y*D+A*X,r[7]=v*_+b*R+y*N+A*G,r[11]=v*S+b*P+y*k+A*Y,r[15]=v*I+b*C+y*z+A*et,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[4],s=t[8],r=t[12],a=t[1],o=t[5],l=t[9],c=t[13],h=t[2],u=t[6],d=t[10],p=t[14],g=t[3],x=t[7],m=t[11],f=t[15],v=l*p-c*d,b=o*p-c*u,y=o*d-l*u,A=a*p-c*h,M=a*d-l*h,_=a*u-o*h;return e*(x*v-m*b+f*y)-i*(g*v-m*A+f*M)+s*(g*b-x*A+f*_)-r*(g*y-x*M+m*_)}determinantAffine(){let t=this.elements,e=t[0],i=t[4],s=t[8],r=t[1],a=t[5],o=t[9],l=t[2],c=t[6],h=t[10];return e*(a*h-o*c)-i*(r*h-o*l)+s*(r*c-a*l)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,i){let s=this.elements;return t.isVector3?(s[12]=t.x,s[13]=t.y,s[14]=t.z):(s[12]=t,s[13]=e,s[14]=i),this}invert(){let t=this.elements,e=t[0],i=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],u=t[9],d=t[10],p=t[11],g=t[12],x=t[13],m=t[14],f=t[15],v=e*o-i*a,b=e*l-s*a,y=e*c-r*a,A=i*l-s*o,M=i*c-r*o,_=s*c-r*l,S=h*x-u*g,I=h*m-d*g,w=h*f-p*g,R=u*m-d*x,P=u*f-p*x,C=d*f-p*m,D=v*C-b*P+y*R+A*w-M*I+_*S;if(D===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let N=1/D;return t[0]=(o*C-l*P+c*R)*N,t[1]=(s*P-i*C-r*R)*N,t[2]=(x*_-m*M+f*A)*N,t[3]=(d*M-u*_-p*A)*N,t[4]=(l*w-a*C-c*I)*N,t[5]=(e*C-s*w+r*I)*N,t[6]=(m*y-g*_-f*b)*N,t[7]=(h*_-d*y+p*b)*N,t[8]=(a*P-o*w+c*S)*N,t[9]=(i*w-e*P-r*S)*N,t[10]=(g*M-x*y+f*v)*N,t[11]=(u*y-h*M-p*v)*N,t[12]=(o*I-a*R-l*S)*N,t[13]=(e*R-i*I+s*S)*N,t[14]=(x*b-g*A-m*v)*N,t[15]=(h*A-u*b+d*v)*N,this}scale(t){let e=this.elements,i=t.x,s=t.y,r=t.z;return e[0]*=i,e[4]*=s,e[8]*=r,e[1]*=i,e[5]*=s,e[9]*=r,e[2]*=i,e[6]*=s,e[10]*=r,e[3]*=i,e[7]*=s,e[11]*=r,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],i=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],s=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,i,s))}makeTranslation(t,e,i){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,i,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),i=Math.sin(t);return this.set(1,0,0,0,0,e,-i,0,0,i,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,0,i,0,0,1,0,0,-i,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,0,i,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let i=Math.cos(e),s=Math.sin(e),r=1-i,a=t.x,o=t.y,l=t.z,c=r*a,h=r*o;return this.set(c*a+i,c*o-s*l,c*l+s*o,0,c*o+s*l,h*o+i,h*l-s*a,0,c*l-s*o,h*l+s*a,r*l*l+i,0,0,0,0,1),this}makeScale(t,e,i){return this.set(t,0,0,0,0,e,0,0,0,0,i,0,0,0,0,1),this}makeShear(t,e,i,s,r,a){return this.set(1,i,r,0,t,1,a,0,e,s,1,0,0,0,0,1),this}compose(t,e,i){let s=this.elements,r=e._x,a=e._y,o=e._z,l=e._w,c=r+r,h=a+a,u=o+o,d=r*c,p=r*h,g=r*u,x=a*h,m=a*u,f=o*u,v=l*c,b=l*h,y=l*u,A=i.x,M=i.y,_=i.z;return s[0]=(1-(x+f))*A,s[1]=(p+y)*A,s[2]=(g-b)*A,s[3]=0,s[4]=(p-y)*M,s[5]=(1-(d+f))*M,s[6]=(m+v)*M,s[7]=0,s[8]=(g+b)*_,s[9]=(m-v)*_,s[10]=(1-(d+x))*_,s[11]=0,s[12]=t.x,s[13]=t.y,s[14]=t.z,s[15]=1,this}decompose(t,e,i){let s=this.elements;t.x=s[12],t.y=s[13],t.z=s[14];let r=this.determinantAffine();if(r===0)return i.set(1,1,1),e.identity(),this;let a=Ln.set(s[0],s[1],s[2]).length(),o=Ln.set(s[4],s[5],s[6]).length(),l=Ln.set(s[8],s[9],s[10]).length();r<0&&(a=-a),pi.copy(this);let c=1/a,h=1/o,u=1/l;return pi.elements[0]*=c,pi.elements[1]*=c,pi.elements[2]*=c,pi.elements[4]*=h,pi.elements[5]*=h,pi.elements[6]*=h,pi.elements[8]*=u,pi.elements[9]*=u,pi.elements[10]*=u,e.setFromRotationMatrix(pi),i.x=a,i.y=o,i.z=l,this}makePerspective(t,e,i,s,r,a,o=li,l=!1){let c=this.elements,h=2*r/(e-t),u=2*r/(i-s),d=(e+t)/(e-t),p=(i+s)/(i-s),g,x;if(l)g=r/(a-r),x=a*r/(a-r);else if(o===li)g=-(a+r)/(a-r),x=-2*a*r/(a-r);else if(o===Yn)g=-a/(a-r),x=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=p,c[13]=0,c[2]=0,c[6]=0,c[10]=g,c[14]=x,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,i,s,r,a,o=li,l=!1){let c=this.elements,h=2/(e-t),u=2/(i-s),d=-(e+t)/(e-t),p=-(i+s)/(i-s),g,x;if(l)g=1/(a-r),x=a/(a-r);else if(o===li)g=-2/(a-r),x=-(a+r)/(a-r);else if(o===Yn)g=-1/(a-r),x=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=p,c[2]=0,c[6]=0,c[10]=g,c[14]=x,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,i=t.elements;for(let s=0;s<16;s++)if(e[s]!==i[s])return!1;return!0}fromArray(t,e=0){for(let i=0;i<16;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t[e+9]=i[9],t[e+10]=i[10],t[e+11]=i[11],t[e+12]=i[12],t[e+13]=i[13],t[e+14]=i[14],t[e+15]=i[15],t}};ca.prototype.isMatrix4=!0;le=ca,Ln=new O,pi=new le,Ou=new O(0,0,0),Bu=new O(1,1,1),Ji=new O,sr=new O,ei=new O,fc=new le,pc=new qe,Hi=class n{constructor(t=0,e=0,i=0,s=n.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=i,this._order=s}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,i,s=this._order){return this._x=t,this._y=e,this._z=i,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,i=!0){let s=t.elements,r=s[0],a=s[4],o=s[8],l=s[1],c=s[5],h=s[9],u=s[2],d=s[6],p=s[10];switch(e){case"XYZ":this._y=Math.asin(Qt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,p),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-Qt(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,p),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(Qt(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,p),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-Qt(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,p),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(Qt(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(o,p));break;case"XZY":this._z=Math.asin(-Qt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,p),this._y=0);break;default:Ot("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,i===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,i){return fc.makeRotationFromQuaternion(t),this.setFromRotationMatrix(fc,e,i)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return pc.setFromEuler(this),this.setFromQuaternion(pc,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Hi.DEFAULT_ORDER="XYZ";vs=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},zu=0,mc=new O,Pn=new qe,Ui=new le,rr=new O,ls=new O,ku=new O,Gu=new qe,gc=new O(1,0,0),_c=new O(0,1,0),xc=new O(0,0,1),vc={type:"added"},Hu={type:"removed"},Dn={type:"childadded",child:null},wo={type:"childremoved",child:null},Ro=!0,Co=!0,Re=class n extends Ri{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:zu++}),this.uuid=qs(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=n.DEFAULT_UP.clone();let t=new O,e=new Hi,i=new qe,s=new O(1,1,1);function r(){i.setFromEuler(e,!1)}function a(){e.setFromQuaternion(i,void 0,!1)}e._onChange(r),i._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new le},normalMatrix:{value:new Bt}}),this.matrix=new le,this.matrixWorld=new le,this.matrixAutoUpdate=Ro,this.matrixWorldAutoUpdate=Co,this.matrixWorldNeedsUpdate=!1,this.layers=new vs,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return Pn.setFromAxisAngle(t,e),this.quaternion.multiply(Pn),this}rotateOnWorldAxis(t,e){return Pn.setFromAxisAngle(t,e),this.quaternion.premultiply(Pn),this}rotateX(t){return this.rotateOnAxis(gc,t)}rotateY(t){return this.rotateOnAxis(_c,t)}rotateZ(t){return this.rotateOnAxis(xc,t)}translateOnAxis(t,e){return mc.copy(t).applyQuaternion(this.quaternion),this.position.add(mc.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(gc,t)}translateY(t){return this.translateOnAxis(_c,t)}translateZ(t){return this.translateOnAxis(xc,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Ui.copy(this.matrixWorld).invert())}lookAt(t,e,i){t.isVector3?rr.copy(t):rr.set(t,e,i);let s=this.parent;this.updateWorldMatrix(!0,!1),ls.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Ui.lookAt(ls,rr,this.up):Ui.lookAt(rr,ls,this.up),this.quaternion.setFromRotationMatrix(Ui),s&&(Ui.extractRotation(s.matrixWorld),Pn.setFromRotationMatrix(Ui),this.quaternion.premultiply(Pn.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(Nt("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(vc),Dn.child=t,this.dispatchEvent(Dn),Dn.child=null):Nt("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(Hu),wo.child=t,this.dispatchEvent(wo),wo.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),Ui.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),Ui.multiply(t.parent.matrixWorld)),t.applyMatrix4(Ui),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(vc),Dn.child=t,this.dispatchEvent(Dn),Dn.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let i=0,s=this.children.length;i<s;i++){let a=this.children[i].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e,i=[]){this[t]===e&&i.push(this);let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].getObjectsByProperty(t,e,i);return i}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(ls,t,ku),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(ls,Gu,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);let e=this.children;for(let i=0,s=e.length;i<s;i++)e[i].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let i=0,s=e.length;i<s;i++)e[i].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,i=t.y,s=t.z,r=this.matrix.elements;r[12]+=e-r[0]*e-r[4]*i-r[8]*s,r[13]+=i-r[1]*e-r[5]*i-r[9]*s,r[14]+=s-r[2]*e-r[6]*i-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let i=0,s=e.length;i<s;i++)e[i].updateMatrixWorld(t)}updateWorldMatrix(t,e,i=!1){let s=this.parent;if(t===!0&&s!==null&&s.updateWorldMatrix(!0,!1)===!0&&(i=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),e===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,i)}return i}toJSON(t){let e=t===void 0||typeof t=="string",i={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,s.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(s.count=this.count),this.isInstancedMesh&&(s.type="InstancedMesh",s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(s.morphTexture=this.morphTexture.toJSON(t))),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(o=>({...o})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(t),s.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];r(t.shapes,u)}else r(t.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(t.materials,this.material[l]));s.material=o}else s.material=r(t.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];s.animations.push(r(t.animations,l))}}if(e){let o=a(t.geometries),l=a(t.materials),c=a(t.textures),h=a(t.images),u=a(t.shapes),d=a(t.skeletons),p=a(t.animations),g=a(t.nodes);o.length>0&&(i.geometries=o),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),u.length>0&&(i.shapes=u),d.length>0&&(i.skeletons=d),p.length>0&&(i.animations=p),g.length>0&&(i.nodes=g)}return i.object=s,i;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let i=0;i<t.children.length;i++){let s=t.children[i];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return Ai('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Ro}static set DEFAULT_MATRIX_AUTO_UPDATE(t){Ai('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Ro=t}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return Ai('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Co}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(t){Ai('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Co=t}};Re.DEFAULT_UP=new O(0,1,0);Ue=class extends Re{constructor(){super(),this.isGroup=!0,this.type="Group"}},Vu={type:"move"},Jn=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Ue,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Ue,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new O,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new O),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Ue,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new O,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new O,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let i of t.hand.values())this._getHandJoint(e,i)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,i){let s=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(let x of t.hand.values()){let m=e.getJointPose(x,i),f=this._getHandJoint(c,x);m!==null&&(f.matrix.fromArray(m.transform.matrix),f.matrix.decompose(f.position,f.quaternion,f.scale),f.matrixWorldNeedsUpdate=!0,f.jointRadius=m.radius),f.visible=m!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],d=h.position.distanceTo(u.position),p=.02,g=.005;c.inputState.pinching&&d>p+g?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&d<=p-g&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,i),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));o!==null&&(s=e.getPose(t.targetRaySpace,i),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(Vu)))}return o!==null&&(o.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let i=new Ue;i.matrixAutoUpdate=!1,i.visible=!1,t.joints[e.jointName]=i,t.add(i)}return t.joints[e.jointName]}},vh={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},mi={h:0,s:0,l:0},gn={h:0,s:0,l:0};zt=class{constructor(t,e,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,i)}set(t,e,i){if(e===void 0&&i===void 0){let s=t;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(t,e,i);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=Ye){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,Kt.colorSpaceToWorking(this,e),this}setRGB(t,e,i,s=Kt.workingColorSpace){return this.r=t,this.g=e,this.b=i,Kt.colorSpaceToWorking(this,s),this}setHSL(t,e,i,s=Kt.workingColorSpace){if(t=Lu(t,1),e=Qt(e,0,1),i=Qt(i,0,1),e===0)this.r=this.g=this.b=i;else{let r=i<=.5?i*(1+e):i+e-i*e,a=2*i-r;this.r=Io(a,r,t+1/3),this.g=Io(a,r,t),this.b=Io(a,r,t-1/3)}return Kt.colorSpaceToWorking(this,s),this}setStyle(t,e=Ye){function i(r){r!==void 0&&parseFloat(r)<1&&Ot("Color: Alpha component of "+t+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(t)){let r,a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,e);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:Ot("Color: Unknown color model "+t)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(t)){let r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(r,16),e);Ot("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=Ye){let i=vh[t.toLowerCase()];return i!==void 0?this.setHex(i,e):Ot("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=ki(t.r),this.g=ki(t.g),this.b=ki(t.b),this}copyLinearToSRGB(t){return this.r=Wn(t.r),this.g=Wn(t.g),this.b=Wn(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=Ye){return Kt.workingToColorSpace(Xe.copy(this),t),Math.round(Qt(Xe.r*255,0,255))*65536+Math.round(Qt(Xe.g*255,0,255))*256+Math.round(Qt(Xe.b*255,0,255))}getHexString(t=Ye){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=Kt.workingColorSpace){Kt.workingToColorSpace(Xe.copy(this),e);let i=Xe.r,s=Xe.g,r=Xe.b,a=Math.max(i,s,r),o=Math.min(i,s,r),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let u=a-o;switch(c=h<=.5?u/(a+o):u/(2-a-o),a){case i:l=(s-r)/u+(s<r?6:0);break;case s:l=(r-i)/u+2;break;case r:l=(i-s)/u+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=Kt.workingColorSpace){return Kt.workingToColorSpace(Xe.copy(this),e),t.r=Xe.r,t.g=Xe.g,t.b=Xe.b,t}getStyle(t=Ye){Kt.workingToColorSpace(Xe.copy(this),t);let e=Xe.r,i=Xe.g,s=Xe.b;return t!==Ye?`color(${t} ${e.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(i*255)},${Math.round(s*255)})`}offsetHSL(t,e,i){return this.getHSL(mi),this.setHSL(mi.h+t,mi.s+e,mi.l+i)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,i){return this.r=t.r+(e.r-t.r)*i,this.g=t.g+(e.g-t.g)*i,this.b=t.b+(e.b-t.b)*i,this}lerpHSL(t,e){this.getHSL(mi),t.getHSL(gn),mi.s===0&&(mi.h=gn.h),gn.s===0&&(gn.h=mi.h);let i=So(mi.h,gn.h,e),s=So(mi.s,gn.s,e),r=So(mi.l,gn.l,e);return this.setHSL(i,s,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,i=this.g,s=this.b,r=t.elements;return this.r=r[0]*e+r[3]*i+r[6]*s,this.g=r[1]*e+r[4]*i+r[7]*s,this.b=r[2]*e+r[5]*i+r[8]*s,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Xe=new zt;zt.NAMES=vh;ys=class n{constructor(t,e=25e-5){this.isFogExp2=!0,this.name="",this.color=new zt(t),this.density=e}clone(){return new n(this.color,this.density)}toJSON(){return{type:"FogExp2",name:this.name,color:this.color.getHex(),density:this.density}}},$n=class extends Re{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Hi,this.environmentIntensity=1,this.environmentRotation=new Hi,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),this.background=t.background!==null?t.background.clone():null,this.environment=t.environment!==null?t.environment.clone():null,this.fog=t.fog!==null?t.fog.clone():null,this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),this.overrideMaterial=t.overrideMaterial!==null?t.overrideMaterial.clone():null,this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}},gi=new O,Fi=new O,Lo=new O,Oi=new O,Nn=new O,Un=new O,yc=new O,Po=new O,Do=new O,No=new O,Uo=new pe,Fo=new pe,Oo=new pe,Ms=class n{constructor(t=new O,e=new O,i=new O){this.a=t,this.b=e,this.c=i}static getNormal(t,e,i,s){s.subVectors(i,e),gi.subVectors(t,e),s.cross(gi);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(t,e,i,s,r){gi.subVectors(s,e),Fi.subVectors(i,e),Lo.subVectors(t,e);let a=gi.dot(gi),o=gi.dot(Fi),l=gi.dot(Lo),c=Fi.dot(Fi),h=Fi.dot(Lo),u=a*c-o*o;if(u===0)return r.set(0,0,0),null;let d=1/u,p=(c*l-o*h)*d,g=(a*h-o*l)*d;return r.set(1-p-g,g,p)}static containsPoint(t,e,i,s){return this.getBarycoord(t,e,i,s,Oi)===null?!1:Oi.x>=0&&Oi.y>=0&&Oi.x+Oi.y<=1}static getInterpolation(t,e,i,s,r,a,o,l){return this.getBarycoord(t,e,i,s,Oi)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Oi.x),l.addScaledVector(a,Oi.y),l.addScaledVector(o,Oi.z),l)}static getInterpolatedAttribute(t,e,i,s,r,a){return Uo.setScalar(0),Fo.setScalar(0),Oo.setScalar(0),Uo.fromBufferAttribute(t,e),Fo.fromBufferAttribute(t,i),Oo.fromBufferAttribute(t,s),a.setScalar(0),a.addScaledVector(Uo,r.x),a.addScaledVector(Fo,r.y),a.addScaledVector(Oo,r.z),a}static isFrontFacing(t,e,i,s){return gi.subVectors(i,e),Fi.subVectors(t,e),gi.cross(Fi).dot(s)<0}set(t,e,i){return this.a.copy(t),this.b.copy(e),this.c.copy(i),this}setFromPointsAndIndices(t,e,i,s){return this.a.copy(t[e]),this.b.copy(t[i]),this.c.copy(t[s]),this}setFromAttributeAndIndices(t,e,i,s){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,i),this.c.fromBufferAttribute(t,s),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return gi.subVectors(this.c,this.b),Fi.subVectors(this.a,this.b),gi.cross(Fi).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return n.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return n.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,i,s,r){return n.getInterpolation(t,this.a,this.b,this.c,e,i,s,r)}containsPoint(t){return n.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return n.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let i=this.a,s=this.b,r=this.c,a,o;Nn.subVectors(s,i),Un.subVectors(r,i),Po.subVectors(t,i);let l=Nn.dot(Po),c=Un.dot(Po);if(l<=0&&c<=0)return e.copy(i);Do.subVectors(t,s);let h=Nn.dot(Do),u=Un.dot(Do);if(h>=0&&u<=h)return e.copy(s);let d=l*u-h*c;if(d<=0&&l>=0&&h<=0&&l-h>0)return a=l/(l-h),e.copy(i).addScaledVector(Nn,a);No.subVectors(t,r);let p=Nn.dot(No),g=Un.dot(No);if(g>=0&&p<=g)return e.copy(r);let x=p*c-l*g;if(x<=0&&c>=0&&g<=0)return o=c/(c-g),e.copy(i).addScaledVector(Un,o);let m=h*g-p*u;if(m<=0&&u-h>=0&&p-g>=0)return yc.subVectors(r,s),o=(u-h)/(u-h+(p-g)),e.copy(s).addScaledVector(yc,o);let f=1/(m+x+d);return a=x*f,o=d*f,e.copy(i).addScaledVector(Nn,a).addScaledVector(Un,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},Ci=class{constructor(t=new O(1/0,1/0,1/0),e=new O(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e+=3)this.expandByPoint(_i.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,i=t.count;e<i;e++)this.expandByPoint(_i.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let i=_i.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(i),this.max.copy(t).add(i),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let i=t.geometry;if(i!==void 0){let r=i.getAttribute("position");if(e===!0&&r!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,_i):_i.fromBufferAttribute(r,a),_i.applyMatrix4(t.matrixWorld),this.expandByPoint(_i);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),ar.copy(t.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),ar.copy(i.boundingBox)),ar.applyMatrix4(t.matrixWorld),this.union(ar)}let s=t.children;for(let r=0,a=s.length;r<a;r++)this.expandByObject(s[r],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return t.isEmpty()?!1:(this.clampPoint(t.center,_i),_i.distanceToSquared(t.center)<=t.radius*t.radius)}intersectsPlane(t){let e,i;return t.normal.x>0?(e=t.normal.x*this.min.x,i=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,i=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,i+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,i+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,i+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,i+=t.normal.z*this.min.z),e<=-t.constant&&i>=-t.constant}intersectsTriangle(t){if(this.isEmpty()||(this.getCenter(cs),or.subVectors(this.max,cs),Fn.subVectors(t.a,cs),On.subVectors(t.b,cs),Bn.subVectors(t.c,cs),!Bo(Wu,Fn,On,Bn,or)))return!1;$i.subVectors(On,Fn),Ki.subVectors(Bn,On),_n.subVectors(Fn,Bn);let e=[0,-$i.z,$i.y,0,-Ki.z,Ki.y,0,-_n.z,_n.y,$i.z,0,-$i.x,Ki.z,0,-Ki.x,_n.z,0,-_n.x,-$i.y,$i.x,0,-Ki.y,Ki.x,0,-_n.y,_n.x,0];return Bo(e,Fn,On,Bn,or)?(lr.crossVectors($i,Ki),e=[lr.x,lr.y,lr.z],Bo(e,Fn,On,Bn,or)):!1}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,_i).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(_i).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(Bi[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),Bi[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),Bi[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),Bi[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),Bi[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),Bi[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),Bi[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),Bi[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(Bi),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},Bi=[new O,new O,new O,new O,new O,new O,new O,new O],_i=new O,ar=new Ci,Fn=new O,On=new O,Bn=new O,$i=new O,Ki=new O,_n=new O,cs=new O,or=new O,lr=new O,xn=new O,Wu=[1,0,0,0,1,0,0,0,1];Ae=new O,cr=new kt,Xu=0,ni=class extends Ri{constructor(t,e,i=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Xu++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=i,this.usage=ph,this.updateRanges=[],this.gpuType=ai,this.version=0,this._normalizationScale=t!==void 0?El(t):void 0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,i){t*=this.itemSize,i*=e.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[t+s]=e.array[i+s];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,i=this.count;e<i;e++)cr.fromBufferAttribute(this,e),cr.applyMatrix3(t),this.setXY(e,cr.x,cr.y);else if(this.itemSize===3)for(let e=0,i=this.count;e<i;e++)Ae.fromBufferAttribute(this,e),Ae.applyMatrix3(t),this.setXYZ(e,Ae.x,Ae.y,Ae.z);return this}applyMatrix4(t){for(let e=0,i=this.count;e<i;e++)Ae.fromBufferAttribute(this,e),Ae.applyMatrix4(t),this.setXYZ(e,Ae.x,Ae.y,Ae.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)Ae.fromBufferAttribute(this,e),Ae.applyNormalMatrix(t),this.setXYZ(e,Ae.x,Ae.y,Ae.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)Ae.fromBufferAttribute(this,e),Ae.transformDirection(t),this.setXYZ(e,Ae.x,Ae.y,Ae.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let i=this.array[t*this.itemSize+e];return this.normalized&&(i=this._denormalize(i)),i}setComponent(t,e,i){return this.normalized&&(i=this._normalize(i)),this.array[t*this.itemSize+e]=i,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=this._denormalize(e)),e}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=this._denormalize(e)),e}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=this._denormalize(e)),e}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=this._denormalize(e)),e}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,i){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i)),this.array[t+0]=e,this.array[t+1]=i,this}setXYZ(t,e,i,s){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),s=this._normalize(s)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=s,this}setXYZW(t,e,i,s,r){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),s=this._normalize(s),r=this._normalize(r)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=s,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):Pu(t,this.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):Du(t,this.array)}},Ss=class extends ni{constructor(t,e,i){super(new Uint16Array(t),e,i)}},bs=class extends ni{constructor(t,e,i){super(new Uint32Array(t),e,i)}},ne=class extends ni{constructor(t,e,i){super(new Float32Array(t),e,i)}},Yu=new Ci,hs=new O,zo=new O,ji=class{constructor(t=new O,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let i=this.center;e!==void 0?i.copy(e):Yu.setFromPoints(t).getCenter(i);let s=0;for(let r=0,a=t.length;r<a;r++)s=Math.max(s,i.distanceToSquared(t[r]));return this.radius=Math.sqrt(s),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return this.radius>=0&&t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){if(this.isEmpty()||t.isEmpty())return!1;let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let i=this.center.distanceToSquared(t);return e.copy(t),i>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;hs.subVectors(t,this.center);let e=hs.lengthSq();if(e>this.radius*this.radius){let i=Math.sqrt(e),s=(i-this.radius)*.5;this.center.addScaledVector(hs,s/i),this.radius+=s}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(zo.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(hs.copy(t.center).add(zo)),this.expandByPoint(hs.copy(t.center).sub(zo))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},qu=0,oi=new le,ko=new Re,zn=new O,ii=new Ci,us=new Ci,bi=new O,hr=new O,ur=new O,Fe=class n extends Ri{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:qu++}),this.uuid=qs(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(Ru(t)?bs:Ss)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,i=0){this.groups.push({start:t,count:e,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let r=new Bt().getNormalMatrix(t);i.applyNormalMatrix(r),i.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(t),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return oi.makeRotationFromQuaternion(t),this.applyMatrix4(oi),this}rotateX(t){return oi.makeRotationX(t),this.applyMatrix4(oi),this}rotateY(t){return oi.makeRotationY(t),this.applyMatrix4(oi),this}rotateZ(t){return oi.makeRotationZ(t),this.applyMatrix4(oi),this}translate(t,e,i){return oi.makeTranslation(t,e,i),this.applyMatrix4(oi),this}scale(t,e,i){return oi.makeScale(t,e,i),this.applyMatrix4(oi),this}lookAt(t){return ko.lookAt(t),ko.updateMatrix(),this.applyMatrix4(ko.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(zn).negate(),this.translate(zn.x,zn.y,zn.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let i=[];for(let s=0,r=t.length;s<r;s++){let a=t[s];i.push(a.x,a.y,a.z||0)}this.setAttribute("position",new ne(i,3))}else{let i=Math.min(t.length,e.count);for(let s=0;s<i;s++){let r=t[s];e.setXYZ(s,r.x,r.y,r.z||0)}t.length>e.count&&Ot("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Ci);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Nt("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new O(-1/0,-1/0,-1/0),new O(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let i=0,s=e.length;i<s;i++){let r=e[i];ii.setFromBufferAttribute(r),this.morphTargetsRelative?(hr.addVectors(this.boundingBox.min,ii.min),ur.addVectors(this.boundingBox.max,ii.max),this.boundingBox.expandByPoint(hr),this.boundingBox.expandByPoint(ur)):(this.boundingBox.expandByPoint(ii.min),this.boundingBox.expandByPoint(ii.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Nt('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new ji);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Nt("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new O,1/0);return}if(t){let i=this.boundingSphere.center;if(ii.setFromBufferAttribute(t),e)for(let r=0,a=e.length;r<a;r++){let o=e[r];us.setFromBufferAttribute(o),this.morphTargetsRelative?(hr.addVectors(ii.min,us.min),ur.addVectors(ii.max,us.max),ii.expandByPoint(hr),ii.expandByPoint(ur)):(ii.expandByPoint(us.min),ii.expandByPoint(us.max))}ii.getCenter(i);let s=0;for(let r=0,a=t.count;r<a;r++)bi.fromBufferAttribute(t,r),s=Math.max(s,i.distanceToSquared(bi));if(e)for(let r=0,a=e.length;r<a;r++){let o=e[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)bi.fromBufferAttribute(o,c),l&&(zn.fromBufferAttribute(t,c),bi.add(zn)),s=Math.max(s,i.distanceToSquared(bi))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&Nt('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){Nt("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=e.position,s=e.normal,r=e.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==i.count)&&(a=new ni(new Float32Array(4*i.count),4),this.setAttribute("tangent",a));let o=[],l=[],c=new Uint8Array(i.count);for(let I=0;I<i.count;I++)o[I]=new O,l[I]=new O;let h=new O,u=new O,d=new O,p=new kt,g=new kt,x=new kt,m=new O,f=new O;function v(I,w,R){c[I]=c[w]=c[R]=1,h.fromBufferAttribute(i,I),u.fromBufferAttribute(i,w),d.fromBufferAttribute(i,R),p.fromBufferAttribute(r,I),g.fromBufferAttribute(r,w),x.fromBufferAttribute(r,R),u.sub(h),d.sub(h),g.sub(p),x.sub(p);let P=1/(g.x*x.y-x.x*g.y);isFinite(P)&&(m.copy(u).multiplyScalar(x.y).addScaledVector(d,-g.y).multiplyScalar(P),f.copy(d).multiplyScalar(g.x).addScaledVector(u,-x.x).multiplyScalar(P),o[I].add(m),o[w].add(m),o[R].add(m),l[I].add(f),l[w].add(f),l[R].add(f))}let b=this.groups;b.length===0&&(b=[{start:0,count:t.count}]);for(let I=0,w=b.length;I<w;++I){let R=b[I],P=R.start,C=R.count;for(let D=P,N=Math.min(t.count,P+C);D<N;D+=3)v(t.getX(D+0),t.getX(D+1),t.getX(D+2))}let y=new O,A=new O,M=new O,_=new O;function S(I){M.fromBufferAttribute(s,I),_.copy(M);let w=o[I];y.copy(w),y.sub(M.multiplyScalar(M.dot(w))).normalize(),y.lengthSq()===0&&(Math.abs(_.x)<.9?y.set(1,0,0):y.set(0,1,0),y.crossVectors(_,y).normalize()),A.crossVectors(_,w);let P=A.dot(l[I])<0?-1:1;a.setXYZW(I,y.x,y.y,y.z,P)}for(let I=0,w=i.count;I<w;++I)c[I]&&S(I);this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==e.count)i=new ni(new Float32Array(e.count*3),3),this.setAttribute("normal",i);else for(let d=0,p=i.count;d<p;d++)i.setXYZ(d,0,0,0);let s=new O,r=new O,a=new O,o=new O,l=new O,c=new O,h=new O,u=new O;if(t)for(let d=0,p=t.count;d<p;d+=3){let g=t.getX(d+0),x=t.getX(d+1),m=t.getX(d+2);s.fromBufferAttribute(e,g),r.fromBufferAttribute(e,x),a.fromBufferAttribute(e,m),h.subVectors(a,r),u.subVectors(s,r),h.cross(u),o.fromBufferAttribute(i,g),l.fromBufferAttribute(i,x),c.fromBufferAttribute(i,m),o.add(h),l.add(h),c.add(h),i.setXYZ(g,o.x,o.y,o.z),i.setXYZ(x,l.x,l.y,l.z),i.setXYZ(m,c.x,c.y,c.z)}else for(let d=0,p=e.count;d<p;d+=3)s.fromBufferAttribute(e,d+0),r.fromBufferAttribute(e,d+1),a.fromBufferAttribute(e,d+2),h.subVectors(a,r),u.subVectors(s,r),h.cross(u),i.setXYZ(d+0,h.x,h.y,h.z),i.setXYZ(d+1,h.x,h.y,h.z),i.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,i=t.count;e<i;e++)bi.fromBufferAttribute(t,e),bi.normalize(),t.setXYZ(e,bi.x,bi.y,bi.z)}toNonIndexed(){function t(o,l){let c=o.array,h=o.itemSize,u=o.normalized,d=new c.constructor(l.length*h),p=0,g=0;for(let x=0,m=l.length;x<m;x++){o.isInterleavedBufferAttribute?p=l[x]*o.data.stride+o.offset:p=l[x]*h;for(let f=0;f<h;f++)d[g++]=c[p++]}return new ni(d,h,u)}if(this.index===null)return Ot("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new n,i=this.index.array,s=this.attributes;for(let o in s){let l=s[o],c=t(l,i);e.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let h=0,u=c.length;h<u;h++){let d=c[h],p=t(d,i);l.push(p)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let i=this.attributes;for(let l in i){let c=i[l];t.data.attributes[l]=c.toJSON(t.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,d=c.length;u<d;u++){let p=c[u];h.push(p.toJSON(t.data))}h.length>0&&(s[l]=h,r=!0)}r&&(t.data.morphAttributes=s,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let i=t.index;i!==null&&this.setIndex(i.clone());let s=t.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(e))}let r=t.morphAttributes;for(let c in r){let h=[],u=r[c];for(let d=0,p=u.length;d<p;d++)h.push(u[d].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let c=0,h=a.length;c<h;c++){let u=a[c];this.addGroup(u.start,u.count,u.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},Go=new O,Zu=new O,Ju=new Bt,xi=class{constructor(t=new O(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,i,s){return this.normal.set(t,e,i),this.constant=s,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,i){let s=Go.subVectors(i,e).cross(Zu.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(s,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,i=!0){let s=t.delta(Go),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let a=-(t.start.dot(this.normal)+this.constant)/r;return i===!0&&(a<0||a>1)?null:e.copy(t.start).addScaledVector(s,a)}intersectsLine(t){let e=this.distanceToPoint(t.start),i=this.distanceToPoint(t.end);return e<0&&i>0||i<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let i=e||Ju.getNormalMatrix(t),s=this.coplanarPoint(Go).applyMatrix4(t),r=this.normal.applyMatrix3(i).normalize();return this.constant=-s.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}},$u=0,tn=class extends Ri{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:$u++}),this.uuid=qs(),this.name="",this.type="Material",this.blending=es,this.side=on,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=il,this.blendDst=nl,this.blendEquation=En,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new zt(0,0,0),this.blendAlpha=0,this.depthFunc=Xn,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=lh,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Lr,this.stencilZFail=Lr,this.stencilZPass=Lr,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let i=t[e];if(i===void 0){Ot(`Material: parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){Ot(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(i):s&&s.isVector2&&i&&i.isVector2||s&&s.isEuler&&i&&i.isEuler||s&&s.isVector3&&i&&i.isVector3?s.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,i.blending=this.blending,i.side=this.side,i.shadowSide=this.shadowSide,i.vertexColors=this.vertexColors,i.opacity=this.opacity,i.transparent=this.transparent,i.blendSrc=this.blendSrc,i.blendDst=this.blendDst,i.blendEquation=this.blendEquation,i.blendSrcAlpha=this.blendSrcAlpha,i.blendDstAlpha=this.blendDstAlpha,i.blendEquationAlpha=this.blendEquationAlpha,i.blendColor=this.blendColor.getHex(),i.blendAlpha=this.blendAlpha,i.depthFunc=this.depthFunc,i.depthTest=this.depthTest,i.depthWrite=this.depthWrite,i.colorWrite=this.colorWrite,i.clipIntersection=this.clipIntersection,i.clipShadows=this.clipShadows,i.stencilWriteMask=this.stencilWriteMask,i.stencilFunc=this.stencilFunc,i.stencilRef=this.stencilRef,i.stencilFuncMask=this.stencilFuncMask,i.stencilFail=this.stencilFail,i.stencilZFail=this.stencilZFail,i.stencilZPass=this.stencilZPass,i.stencilWrite=this.stencilWrite,i.polygonOffset=this.polygonOffset,i.polygonOffsetFactor=this.polygonOffsetFactor,i.polygonOffsetUnits=this.polygonOffsetUnits,i.dithering=this.dithering,i.alphaTest=this.alphaTest,i.alphaHash=this.alphaHash,i.alphaToCoverage=this.alphaToCoverage,i.premultipliedAlpha=this.premultipliedAlpha,i.forceSinglePass=this.forceSinglePass,i.allowOverride=this.allowOverride,i.visible=this.visible,i.toneMapped=this.toneMapped,i.name=this.name,this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(i.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(i.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(i.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(i.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(i.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(t).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(t).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(t).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(t).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(t).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(i.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(i.rotation=this.rotation),this.depthPacking!==void 0&&(i.depthPacking=this.depthPacking),this.linewidth!==void 0&&(i.linewidth=this.linewidth),this.linecap!==void 0&&(i.linecap=this.linecap),this.linejoin!==void 0&&(i.linejoin=this.linejoin),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.wireframe!==void 0&&(i.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(i.flatShading=this.flatShading),this.fog!==void 0&&(i.fog=this.fog),Object.keys(this.userData).length>0&&(i.userData=this.userData);function s(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(e){let r=s(t.textures),a=s(t.images);r.length>0&&(i.textures=r),a.length>0&&(i.images=a)}return i}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new zt().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.diffuseRoughness!==void 0&&(this.diffuseRoughness=t.diffuseRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum),t.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1]),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance===null?1/0:t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(i=>new xi().fromJSON(i))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let i=t.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new kt().fromArray(i)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new kt().fromArray(t.clearcoatNormalScale)),t.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,i=null;if(e!==null){let s=e.length;i=new Array(s);for(let r=0;r!==s;++r)i[r]=e[r].clone()}return this.clippingPlanes=i,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}},zi=new O,Ho=new O,dr=new O,fr=new O,Xr=class{constructor(t=new O,e=new O(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,zi)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let i=e.dot(this.direction);return i<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=zi.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(zi.copy(this.origin).addScaledVector(this.direction,e),zi.distanceToSquared(t))}distanceSqToSegment(t,e,i,s){Ho.copy(t).add(e).multiplyScalar(.5),dr.copy(e).sub(t).normalize(),fr.copy(this.origin).sub(Ho);let r=t.distanceTo(e)*.5,a=-this.direction.dot(dr),o=fr.dot(this.direction),l=-fr.dot(dr),c=fr.lengthSq(),h=Math.abs(1-a*a),u,d,p,g;if(h>0)if(u=a*l-o,d=a*o-l,g=r*h,u>=0)if(d>=-g)if(d<=g){let x=1/h;u*=x,d*=x,p=u*(u+a*d+2*o)+d*(a*u+d+2*l)+c}else d=r,u=Math.max(0,-(a*d+o)),p=-u*u+d*(d+2*l)+c;else d=-r,u=Math.max(0,-(a*d+o)),p=-u*u+d*(d+2*l)+c;else d<=-g?(u=Math.max(0,-(-a*r+o)),d=u>0?-r:Math.min(Math.max(-r,-l),r),p=-u*u+d*(d+2*l)+c):d<=g?(u=0,d=Math.min(Math.max(-r,-l),r),p=d*(d+2*l)+c):(u=Math.max(0,-(a*r+o)),d=u>0?r:Math.min(Math.max(-r,-l),r),p=-u*u+d*(d+2*l)+c);else d=a>0?-r:r,u=Math.max(0,-(a*d+o)),p=-u*u+d*(d+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,u),s&&s.copy(Ho).addScaledVector(dr,d),p}intersectSphere(t,e){if(t.radius<0)return null;zi.subVectors(t.center,this.origin);let i=zi.dot(this.direction),s=zi.dot(zi)-i*i,r=t.radius*t.radius;if(s>r)return null;let a=Math.sqrt(r-s),o=i-a,l=i+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(t.normal)+t.constant)/e;return i>=0?i:null}intersectPlane(t,e){let i=this.distanceToPlane(t);return i===null?null:this.at(i,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let i,s,r,a,o,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(i=(t.min.x-d.x)*c,s=(t.max.x-d.x)*c):(i=(t.max.x-d.x)*c,s=(t.min.x-d.x)*c),h>=0?(r=(t.min.y-d.y)*h,a=(t.max.y-d.y)*h):(r=(t.max.y-d.y)*h,a=(t.min.y-d.y)*h),i>a||r>s||((r>i||isNaN(i))&&(i=r),(a<s||isNaN(s))&&(s=a),u>=0?(o=(t.min.z-d.z)*u,l=(t.max.z-d.z)*u):(o=(t.max.z-d.z)*u,l=(t.min.z-d.z)*u),i>l||o>s)||((o>i||i!==i)&&(i=o),(l<s||s!==s)&&(s=l),s<0)?null:this.at(i>=0?i:s,e)}intersectsBox(t){return this.intersectBox(t,zi)!==null}intersectTriangle(t,e,i,s,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,u=t.x-a.x,d=t.y-a.y,p=t.z-a.z,g=e.x-a.x,x=e.y-a.y,m=e.z-a.z,f=i.x-a.x,v=i.y-a.y,b=i.z-a.z,y=Math.abs(l),A=Math.abs(c),M=Math.abs(h),_,S,I,w,R,P,C,D,N,k,z,X;if(y>=A&&y>=M?(I=l,P=u,N=g,X=f,l>=0?(_=c,S=h,w=d,R=p,C=x,D=m,k=v,z=b):(_=h,S=c,w=p,R=d,C=m,D=x,k=b,z=v)):A>=M?(I=c,P=d,N=x,X=v,c>=0?(_=h,S=l,w=p,R=u,C=m,D=g,k=b,z=f):(_=l,S=h,w=u,R=p,C=g,D=m,k=f,z=b)):(I=h,P=p,N=m,X=b,h>=0?(_=l,S=c,w=u,R=d,C=g,D=x,k=f,z=v):(_=c,S=l,w=d,R=u,C=x,D=g,k=v,z=f)),I===0)return null;let G=_/I,Y=S/I,et=1/I,ot=w-G*P,It=R-Y*P,Z=C-G*N,st=D-Y*N,ht=k-G*X,ft=z-Y*X,at=ht*st-ft*Z,St=ot*ft-It*ht,Jt=Z*It-st*ot;if(s){if(at<0||St<0||Jt<0)return null}else if((at<0||St<0||Jt<0)&&(at>0||St>0||Jt>0))return null;let wt=at+St+Jt;if(wt===0)return null;let jt=et*(at*P+St*N+Jt*X);return(wt>0?jt<0:jt>0)?null:this.at(jt/wt,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Oe=class extends tn{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new zt(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Hi,this.combine=sl,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},Mc=new le,vn=new Xr,pr=new ji,Sc=new O,mr=new O,gr=new O,_r=new O,bc=new O,Ec=new O,Tc=new O,xr=new kt,vr=new kt,yr=new kt,Vo=new pe,Mr=new pe,Ac=new O,Sr=new O,Gt=class extends Re{constructor(t=new Fe,e=new Oe){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this.count=t.count,this}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let s=e[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(t,e){return this.getVertexAttribute("position",t,e)}getVertexAttribute(t,e,i){let s=this.geometry,r=s.attributes[t],a=s.morphAttributes[t],o=s.morphTargetsRelative;i.fromBufferAttribute(r,e);let l=this.morphTargetInfluences;if(a&&l){Mr.setScalar(0);for(let c=0,h=a.length;c<h;c++){let u=l[c];u!==0&&(Vo.fromBufferAttribute(a[c],e),o?Mr.addScaledVector(Vo,u):Mr.addScaledVector(Vo.sub(i),u))}i.add(Mr)}return i}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),pr.copy(i.boundingSphere),pr.applyMatrix4(r),vn.copy(t.ray).recast(t.near),!(pr.containsPoint(vn.origin)===!1&&(vn.intersectSphere(pr,Sc)===null||vn.origin.distanceToSquared(Sc)>(t.far-t.near)**2))&&(Mc.copy(r).invert(),vn.copy(t.ray).applyMatrix4(Mc),!(i.boundingBox!==null&&vn.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(t,e,vn)))}_computeIntersections(t,e,i){let s,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,d=r.groups,p=r.drawRange;if(o!==null)if(Array.isArray(a))for(let g=0,x=d.length;g<x;g++){let m=d[g],f=a[m.materialIndex],v=Math.max(m.start,p.start),b=Math.min(o.count,Math.min(m.start+m.count,p.start+p.count));for(let y=v,A=b;y<A;y+=3){let M=o.getX(y),_=o.getX(y+1),S=o.getX(y+2);s=br(this,f,t,i,c,h,u,M,_,S),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{let g=Math.max(0,p.start),x=Math.min(o.count,p.start+p.count);for(let m=g,f=x;m<f;m+=3){let v=o.getX(m),b=o.getX(m+1),y=o.getX(m+2);s=br(this,a,t,i,c,h,u,v,b,y),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}else if(l!==void 0)if(Array.isArray(a))for(let g=0,x=d.length;g<x;g++){let m=d[g],f=a[m.materialIndex],v=Math.max(m.start,p.start),b=Math.min(l.count,Math.min(m.start+m.count,p.start+p.count));for(let y=v,A=b;y<A;y+=3){let M=y,_=y+1,S=y+2;s=br(this,f,t,i,c,h,u,M,_,S),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{let g=Math.max(0,p.start),x=Math.min(l.count,p.start+p.count);for(let m=g,f=x;m<f;m+=3){let v=m,b=m+1,y=m+2;s=br(this,a,t,i,c,h,u,v,b,y),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}}};Es=class extends Qe{constructor(t=null,e=1,i=1,s,r,a,o,l,c=ye,h=ye,u,d){super(null,a,o,l,c,h,s,r,u,d),this.isDataTexture=!0,this.image={data:t,width:e,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},Ts=class extends ni{constructor(t,e,i,s=1){super(t,e,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){let t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}},kn=new le,wc=new le,Er=[],Rc=new Ci,Qu=new le,ds=new Gt,fs=new ji,Ii=class extends Gt{constructor(t,e,i){super(t,e),this.isInstancedMesh=!0,this.instanceMatrix=new Ts(new Float32Array(i*16),16),this.instanceColor=null,this.morphTexture=null,this.previousMorphTexture=null,this.count=i,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<i;s++)this.setMatrixAt(s,Qu)}computeBoundingBox(){let t=this.geometry,e=this.count;this.boundingBox===null&&(this.boundingBox=new Ci),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let i=0;i<e;i++)this.getMatrixAt(i,kn),Rc.copy(t.boundingBox).applyMatrix4(kn),this.boundingBox.union(Rc)}computeBoundingSphere(){let t=this.geometry,e=this.count;this.boundingSphere===null&&(this.boundingSphere=new ji),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let i=0;i<e;i++)this.getMatrixAt(i,kn),fs.copy(t.boundingSphere).applyMatrix4(kn),this.boundingSphere.union(fs)}copy(t,e){return super.copy(t,e),this.instanceMatrix.copy(t.instanceMatrix),this.morphTexture=t.morphTexture!==null?t.morphTexture.clone():null,this.instanceColor=t.instanceColor!==null?t.instanceColor.clone():null,this.count=t.count,this.boundingBox=t.boundingBox!==null?t.boundingBox.clone():null,this.boundingSphere=t.boundingSphere!==null?t.boundingSphere.clone():null,this}getColorAt(t,e){return this.instanceColor===null?e.setRGB(1,1,1):e.fromArray(this.instanceColor.array,t*3)}getMatrixAt(t,e){return e.fromArray(this.instanceMatrix.array,t*16)}getMorphAt(t,e){let i=e.morphTargetInfluences,s=this.morphTexture.source.data.data,r=i.length+1,a=t*r+1;for(let o=0;o<i.length;o++)i[o]=s[a+o]}raycast(t,e){let i=this.matrixWorld,s=this.count;if(ds.geometry=this.geometry,ds.material=this.material,ds.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),fs.copy(this.boundingSphere),fs.applyMatrix4(i),t.ray.intersectsSphere(fs)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,kn),wc.multiplyMatrices(i,kn),ds.matrixWorld=wc,ds.raycast(t,Er);for(let a=0,o=Er.length;a<o;a++){let l=Er[a];l.instanceId=r,l.object=this,e.push(l)}Er.length=0}}setColorAt(t,e){return this.instanceColor===null&&(this.instanceColor=new Ts(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),e.toArray(this.instanceColor.array,t*3),this}setMatrixAt(t,e){return e.toArray(this.instanceMatrix.array,t*16),this}setMorphAt(t,e){let i=e.morphTargetInfluences,s=i.length+1;this.morphTexture===null&&(this.morphTexture=new Es(new Float32Array(s*this.count),s,this.count,ma,ai));let r=this.morphTexture.source.data.data,a=0;for(let c=0;c<i.length;c++)a+=i[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=s*t;return r[l]=o,r.set(i,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this.previousMorphTexture!==null&&(this.previousMorphTexture.dispose(),this.previousMorphTexture=null)}},yn=new ji,ju=new kt(.5,.5),Tr=new O,en=class{constructor(t=new xi,e=new xi,i=new xi,s=new xi,r=new xi,a=new xi){this.planes=[t,e,i,s,r,a]}set(t,e,i,s,r,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(i),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(t){let e=this.planes;for(let i=0;i<6;i++)e[i].copy(t.planes[i]);return this}setFromProjectionMatrix(t,e=li,i=!1){let s=this.planes,r=t.elements,a=r[0],o=r[1],l=r[2],c=r[3],h=r[4],u=r[5],d=r[6],p=r[7],g=r[8],x=r[9],m=r[10],f=r[11],v=r[12],b=r[13],y=r[14],A=r[15];if(s[0].setComponents(c-a,p-h,f-g,A-v).normalize(),s[1].setComponents(c+a,p+h,f+g,A+v).normalize(),s[2].setComponents(c+o,p+u,f+x,A+b).normalize(),s[3].setComponents(c-o,p-u,f-x,A-b).normalize(),i)s[4].setComponents(l,d,m,y).normalize(),s[5].setComponents(c-l,p-d,f-m,A-y).normalize();else if(s[4].setComponents(c-l,p-d,f-m,A-y).normalize(),e===li)s[5].setComponents(c+l,p+d,f+m,A+y).normalize();else if(e===Yn)s[5].setComponents(l,d,m,y).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),yn.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),yn.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(yn)}intersectsSprite(t){yn.center.set(0,0,0);let e=ju.distanceTo(t.center);return yn.radius=.7071067811865476+e,yn.applyMatrix4(t.matrixWorld),this.intersectsSphere(yn)}intersectsSphere(t){let e=this.planes,i=t.center,s=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(i)<s)return!1;return!0}intersectsBox(t){let e=this.planes;for(let i=0;i<6;i++){let s=e[i];if(Tr.x=s.normal.x>0?t.max.x:t.min.x,Tr.y=s.normal.y>0?t.max.y:t.min.y,Tr.z=s.normal.z>0?t.max.z:t.min.z,s.distanceToPoint(Tr)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let i=0;i<6;i++)if(e[i].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},Cc=new le,Yr=class n{constructor(){this.coordinateSystem=li,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,i=this._frustums;for(let s=0;s<e.length;s++){let r=e[s];Cc.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),i[s]===void 0&&(i[s]=new en),i[s].setFromProjectionMatrix(Cc,r.coordinateSystem,r.reversedDepth)}return this._count=e.length,this}getFrustum(t){return this._frustums[t]}intersectsObject(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,i=t._frustums;for(let s=0;s<t._count;s++)e[s]===void 0&&(e[s]=new en),e[s].copy(i[s]);return this._count=t._count,this}clone(){return new n().copy(this)}},As=class extends Qe{constructor(t=[],e=Xi,i,s,r,a,o,l,c,h){super(t,e,i,s,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}},Kn=class extends Qe{constructor(t,e,i,s,r,a,o,l,c){super(t,e,i,s,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}},Vi=class extends Qe{constructor(t,e,i=vi,s,r,a,o=ye,l=ye,c,h=wi,u=1){if(h!==wi&&h!==Pi)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let d={width:t,height:e,depth:u};super(d,s,r,a,o,l,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new Zn(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}},ws=class extends Vi{constructor(t,e=vi,i=Xi,s,r,a=ye,o=ye,l,c=wi){let h={width:t,height:t,depth:1},u=[h,h,h,h,h,h];super(t,t,e,i,s,r,a,o,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}},Rs=class extends Qe{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}},Ce=class n extends Fe{constructor(t=1,e=1,i=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:i,widthSegments:s,heightSegments:r,depthSegments:a};let o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],h=[],u=[],d=0,p=0;g("z","y","x",-1,-1,i,e,t,a,r,0),g("z","y","x",1,-1,i,e,-t,a,r,1),g("x","z","y",1,1,t,i,e,s,a,2),g("x","z","y",1,-1,t,i,-e,s,a,3),g("x","y","z",1,-1,t,e,i,s,r,4),g("x","y","z",-1,-1,t,e,-i,s,r,5),this.setIndex(l),this.setAttribute("position",new ne(c,3)),this.setAttribute("normal",new ne(h,3)),this.setAttribute("uv",new ne(u,2));function g(x,m,f,v,b,y,A,M,_,S,I){let w=y/_,R=A/S,P=y/2,C=A/2,D=M/2,N=_+1,k=S+1,z=0,X=0,G=new O;for(let Y=0;Y<k;Y++){let et=Y*R-C;for(let ot=0;ot<N;ot++){let It=ot*w-P;G[x]=It*v,G[m]=et*b,G[f]=D,c.push(G.x,G.y,G.z),G[x]=0,G[m]=0,G[f]=M>0?1:-1,h.push(G.x,G.y,G.z),u.push(ot/_),u.push(1-Y/S),z+=1}}for(let Y=0;Y<S;Y++)for(let et=0;et<_;et++){let ot=d+et+N*Y,It=d+et+N*(Y+1),Z=d+(et+1)+N*(Y+1),st=d+(et+1)+N*Y;l.push(ot,It,st),l.push(It,Z,st),X+=6}o.addGroup(p,X,I),p+=X,d+=z}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},Mn=class n extends Fe{constructor(t=1,e=1,i=4,s=8,r=1){super(),this.type="CapsuleGeometry",this.parameters={radius:t,height:e,capSegments:i,radialSegments:s,heightSegments:r},e=Math.max(0,e),i=Math.max(1,Math.floor(i)),s=Math.max(3,Math.floor(s)),r=Math.max(1,Math.floor(r));let a=[],o=[],l=[],c=[],h=e/2,u=Math.PI/2*t,d=e,p=2*u+d,g=i*2+r,x=s+1,m=new O,f=new O;for(let v=0;v<=g;v++){let b=0,y=0,A=0,M=0;if(v<=i){let I=v/i,w=I*Math.PI/2;y=-h-t*Math.cos(w),A=t*Math.sin(w),M=-t*Math.cos(w),b=I*u}else if(v<=i+r){let I=(v-i)/r;y=-h+I*e,A=t,M=0,b=u+I*d}else{let I=(v-i-r)/i,w=I*Math.PI/2;y=h+t*Math.sin(w),A=t*Math.cos(w),M=t*Math.sin(w),b=u+d+I*u}let _=Math.max(0,Math.min(1,b/p)),S=0;v===0?S=-.5/s:v===g&&(S=.5/s);for(let I=0;I<=s;I++){let w=I/s,R=w*Math.PI*2,P=Math.sin(R),C=Math.cos(R);f.x=-A*C,f.y=y,f.z=A*P,o.push(f.x,f.y,f.z),m.set(-A*C,M,A*P),m.normalize(),l.push(m.x,m.y,m.z),c.push(w+S,_)}if(v>0){let I=(v-1)*x;for(let w=0;w<s;w++){let R=I+w,P=I+w+1,C=v*x+w,D=v*x+w+1;a.push(R,P,C),a.push(P,D,C)}}}this.setIndex(a),this.setAttribute("position",new ne(o,3)),this.setAttribute("normal",new ne(l,3)),this.setAttribute("uv",new ne(c,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.radius,t.height,t.capSegments,t.radialSegments,t.heightSegments)}},Qn=class n extends Fe{constructor(t=1,e=32,i=0,s=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:t,segments:e,thetaStart:i,thetaLength:s},e=Math.max(3,e);let r=[],a=[],o=[],l=[],c=new O,h=new kt;a.push(0,0,0),o.push(0,0,1),l.push(.5,.5);for(let u=0,d=3;u<=e;u++,d+=3){let p=i+u/e*s;c.x=t*Math.cos(p),c.y=t*Math.sin(p),a.push(c.x,c.y,c.z),o.push(0,0,1),h.x=(a[d]/t+1)/2,h.y=(a[d+1]/t+1)/2,l.push(h.x,h.y)}for(let u=1;u<=e;u++)r.push(u,u+1,0);this.setIndex(r),this.setAttribute("position",new ne(a,3)),this.setAttribute("normal",new ne(o,3)),this.setAttribute("uv",new ne(l,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.radius,t.segments,t.thetaStart,t.thetaLength)}},ci=class n extends Fe{constructor(t=1,e=1,i=1,s=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:i,radialSegments:s,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};let c=this;s=Math.floor(s),r=Math.floor(r);let h=[],u=[],d=[],p=[],g=0,x=[],m=i/2,f=0;v(),a===!1&&(t>0&&b(!0),e>0&&b(!1)),this.setIndex(h),this.setAttribute("position",new ne(u,3)),this.setAttribute("normal",new ne(d,3)),this.setAttribute("uv",new ne(p,2));function v(){let y=new O,A=new O,M=0,_=(e-t)/i;for(let S=0;S<=r;S++){let I=[],w=S/r,R=w*(e-t)+t;for(let P=0;P<=s;P++){let C=P/s,D=C*l+o,N=Math.sin(D),k=Math.cos(D);A.x=R*N,A.y=-w*i+m,A.z=R*k,u.push(A.x,A.y,A.z),y.set(N,_,k).normalize(),d.push(y.x,y.y,y.z),p.push(C,1-w),I.push(g++)}x.push(I)}for(let S=0;S<s;S++)for(let I=0;I<r;I++){let w=x[I][S],R=x[I+1][S],P=x[I+1][S+1],C=x[I][S+1];(t>0||I!==0)&&(h.push(w,R,C),M+=3),(e>0||I!==r-1)&&(h.push(R,P,C),M+=3)}c.addGroup(f,M,0),f+=M}function b(y){let A=g,M=new kt,_=new O,S=0,I=y===!0?t:e,w=y===!0?1:-1;for(let P=1;P<=s;P++)u.push(0,m*w,0),d.push(0,w,0),p.push(.5,.5),g++;let R=g;for(let P=0;P<=s;P++){let D=P/s*l+o,N=Math.cos(D),k=Math.sin(D);_.x=I*k,_.y=m*w,_.z=I*N,u.push(_.x,_.y,_.z),d.push(0,w,0),M.x=N*.5+.5,M.y=k*.5*w+.5,p.push(M.x,M.y),g++}for(let P=0;P<s;P++){let C=A+P,D=R+P;y===!0?h.push(D,D+1,C):h.push(D+1,D,C),S+=3}c.addGroup(f,S,y===!0?1:2),f+=S}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},qr=class n extends Fe{constructor(t=[],e=[],i=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:e,radius:i,detail:s};let r=[],a=[];o(s),c(i),h(),this.setAttribute("position",new ne(r,3)),this.setAttribute("normal",new ne(r.slice(),3)),this.setAttribute("uv",new ne(a,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function o(v){let b=new O,y=new O,A=new O;for(let M=0;M<e.length;M+=3)p(e[M+0],b),p(e[M+1],y),p(e[M+2],A),l(b,y,A,v)}function l(v,b,y,A){let M=A+1,_=[];for(let S=0;S<=M;S++){_[S]=[];let I=v.clone().lerp(y,S/M),w=b.clone().lerp(y,S/M),R=M-S;for(let P=0;P<=R;P++)P===0&&S===M?_[S][P]=I:_[S][P]=I.clone().lerp(w,P/R)}for(let S=0;S<M;S++)for(let I=0;I<2*(M-S)-1;I++){let w=Math.floor(I/2);I%2===0?(d(_[S][w+1]),d(_[S+1][w]),d(_[S][w])):(d(_[S][w+1]),d(_[S+1][w+1]),d(_[S+1][w]))}}function c(v){let b=new O;for(let y=0;y<r.length;y+=3)b.x=r[y+0],b.y=r[y+1],b.z=r[y+2],b.normalize().multiplyScalar(v),r[y+0]=b.x,r[y+1]=b.y,r[y+2]=b.z}function h(){let v=new O;for(let b=0;b<r.length;b+=3){v.x=r[b+0],v.y=r[b+1],v.z=r[b+2];let y=m(v)/2/Math.PI+.5,A=f(v)/Math.PI+.5;a.push(y,1-A)}g(),u()}function u(){for(let v=0;v<a.length;v+=6){let b=a[v+0],y=a[v+2],A=a[v+4],M=Math.max(b,y,A),_=Math.min(b,y,A);M>.9&&_<.1&&(b<.2&&(a[v+0]+=1),y<.2&&(a[v+2]+=1),A<.2&&(a[v+4]+=1))}}function d(v){r.push(v.x,v.y,v.z)}function p(v,b){let y=v*3;b.x=t[y+0],b.y=t[y+1],b.z=t[y+2]}function g(){let v=new O,b=new O,y=new O,A=new O,M=new kt,_=new kt,S=new kt;for(let I=0,w=0;I<r.length;I+=9,w+=6){v.set(r[I+0],r[I+1],r[I+2]),b.set(r[I+3],r[I+4],r[I+5]),y.set(r[I+6],r[I+7],r[I+8]),M.set(a[w+0],a[w+1]),_.set(a[w+2],a[w+3]),S.set(a[w+4],a[w+5]),A.copy(v).add(b).add(y).divideScalar(3);let R=m(A);x(M,w+0,v,R),x(_,w+2,b,R),x(S,w+4,y,R)}}function x(v,b,y,A){A<0&&v.x===1&&(a[b]=v.x-1),y.x===0&&y.z===0&&(a[b]=A/2/Math.PI+.5)}function m(v){return Math.atan2(v.z,-v.x)}function f(v){return Math.atan2(-v.y,Math.sqrt(v.x*v.x+v.z*v.z))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.vertices,t.indices,t.radius,t.detail)}},Cs=class n extends qr{constructor(t=1,e=0){let i=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],s=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(i,s,t,e),this.type="OctahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new n(t.radius,t.detail)}},Wi=class n extends Fe{constructor(t=1,e=1,i=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:i,heightSegments:s};let r=t/2,a=e/2,o=Math.floor(i),l=Math.floor(s),c=o+1,h=l+1,u=t/o,d=e/l,p=[],g=[],x=[],m=[];for(let f=0;f<h;f++){let v=f*d-a;for(let b=0;b<c;b++){let y=b*u-r;g.push(y,-v,0),x.push(0,0,1),m.push(b/o),m.push(1-f/l)}}for(let f=0;f<l;f++)for(let v=0;v<o;v++){let b=v+c*f,y=v+c*(f+1),A=v+1+c*(f+1),M=v+1+c*f;p.push(b,y,M),p.push(y,A,M)}this.setIndex(p),this.setAttribute("position",new ne(g,3)),this.setAttribute("normal",new ne(x,3)),this.setAttribute("uv",new ne(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.width,t.height,t.widthSegments,t.heightSegments)}},Is=class n extends Fe{constructor(t=.5,e=1,i=32,s=1,r=0,a=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:t,outerRadius:e,thetaSegments:i,phiSegments:s,thetaStart:r,thetaLength:a},i=Math.max(3,i),s=Math.max(1,s);let o=[],l=[],c=[],h=[],u=t,d=(e-t)/s,p=new O,g=new kt;for(let x=0;x<=s;x++){for(let m=0;m<=i;m++){let f=r+m/i*a;p.x=u*Math.cos(f),p.y=u*Math.sin(f),l.push(p.x,p.y,p.z),c.push(0,0,1),g.x=(p.x/e+1)/2,g.y=(p.y/e+1)/2,h.push(g.x,g.y)}u+=d}for(let x=0;x<s;x++){let m=x*(i+1);for(let f=0;f<i;f++){let v=f+m,b=v,y=v+i+1,A=v+i+2,M=v+1;o.push(b,y,M),o.push(y,A,M)}}this.setIndex(o),this.setAttribute("position",new ne(l,3)),this.setAttribute("normal",new ne(c,3)),this.setAttribute("uv",new ne(h,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.innerRadius,t.outerRadius,t.thetaSegments,t.phiSegments,t.thetaStart,t.thetaLength)}},nn=class n extends Fe{constructor(t=1,e=32,i=16,s=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:i,phiStart:s,phiLength:r,thetaStart:a,thetaLength:o},e=Math.max(3,Math.floor(e)),i=Math.max(2,Math.floor(i));let l=Math.min(a+o,Math.PI),c=0,h=[],u=new O,d=new O,p=[],g=[],x=[],m=[];for(let f=0;f<=i;f++){let v=[],b=f/i,y=a+b*o,A=t*Math.cos(y),M=Math.sqrt(t*t-A*A),_=0;f===0&&a===0?_=.5/e:f===i&&l===Math.PI&&(_=-.5/e);for(let S=0;S<=e;S++){let I=S/e,w=s+I*r;u.x=-M*Math.cos(w),u.y=A,u.z=M*Math.sin(w),g.push(u.x,u.y,u.z),d.copy(u).normalize(),x.push(d.x,d.y,d.z),m.push(I+_,1-b),v.push(c++)}h.push(v)}for(let f=0;f<i;f++)for(let v=0;v<e;v++){let b=h[f][v+1],y=h[f][v],A=h[f+1][v],M=h[f+1][v+1];(f!==0||a>0)&&p.push(b,y,M),(f!==i-1||l<Math.PI)&&p.push(y,A,M)}this.setIndex(p),this.setAttribute("position",new ne(g,3)),this.setAttribute("normal",new ne(x,3)),this.setAttribute("uv",new ne(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}},Sn=class n extends Fe{constructor(t=1,e=.4,i=12,s=48,r=Math.PI*2,a=0,o=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:t,tube:e,radialSegments:i,tubularSegments:s,arc:r,thetaStart:a,thetaLength:o},i=Math.floor(i),s=Math.floor(s);let l=[],c=[],h=[],u=[],d=new O,p=new O,g=new O;for(let x=0;x<=i;x++){let m=a+x/i*o;for(let f=0;f<=s;f++){let v=f/s*r;p.x=(t+e*Math.cos(m))*Math.cos(v),p.y=(t+e*Math.cos(m))*Math.sin(v),p.z=e*Math.sin(m),c.push(p.x,p.y,p.z),d.x=t*Math.cos(v),d.y=t*Math.sin(v),g.subVectors(p,d).normalize(),h.push(g.x,g.y,g.z),u.push(f/s),u.push(x/i)}}for(let x=1;x<=i;x++)for(let m=1;m<=s;m++){let f=(s+1)*x+m-1,v=(s+1)*(x-1)+m-1,b=(s+1)*(x-1)+m,y=(s+1)*x+m;l.push(f,v,y),l.push(v,b,y)}this.setIndex(l),this.setAttribute("position",new ne(c,3)),this.setAttribute("normal",new ne(h,3)),this.setAttribute("uv",new ne(u,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new n(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}};yh={clone:wn,merge:Ze},ed=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,id=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,hi=class extends tn{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=ed,this.fragmentShader=id,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=wn(t.uniforms),this.uniformsGroups=td(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.linewidth=t.linewidth,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let s in this.uniforms){let a=this.uniforms[s].value;a&&a.isTexture?e.uniforms[s]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[s]={type:"m4",value:a.toArray()}:e.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let i={};for(let s in this.extensions)this.extensions[s]===!0&&(i[s]=!0);return Object.keys(i).length>0&&(e.extensions=i),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let i in t.uniforms){let s=t.uniforms[i];switch(this.uniforms[i]={},s.type){case"t":this.uniforms[i].value=e[s.value]||null;break;case"c":this.uniforms[i].value=new zt().setHex(s.value);break;case"v2":this.uniforms[i].value=new kt().fromArray(s.value);break;case"v3":this.uniforms[i].value=new O().fromArray(s.value);break;case"v4":this.uniforms[i].value=new pe().fromArray(s.value);break;case"m3":this.uniforms[i].value=new Bt().fromArray(s.value);break;case"m4":this.uniforms[i].value=new le().fromArray(s.value);break;default:this.uniforms[i].value=s.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let i in t.extensions)this.extensions[i]=t.extensions[i];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}},Zr=class extends hi{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}},Ee=class extends tn{constructor(t){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new zt(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new zt(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Ja,this.normalScale=new kt(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Hi,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.defines={STANDARD:""},this.color.copy(t.color),this.roughness=t.roughness,this.metalness=t.metalness,this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.roughnessMap=t.roughnessMap,this.metalnessMap=t.metalnessMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.envMapIntensity=t.envMapIntensity,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},Jr=class extends tn{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=ah,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},$r=class extends tn{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}};sn=class{constructor(t,e,i,s){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new e.constructor(i),this.sampleValues=e,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,i=this._cachedIndex,s=e[i],r=e[i-1];i:{t:{let a;e:{n:if(!(t<s)){for(let o=i+2;;){if(s===void 0){if(t<r)break n;return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===o)break;if(r=s,s=e[++i],t<s)break t}a=e.length;break e}if(!(t>=r)){let o=e[1];t<o&&(i=2,r=o);for(let l=i-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===l)break;if(s=r,r=e[--i-1],t>=r)break t}a=i,i=0;break e}break i}for(;i<a;){let o=i+a>>>1;t<e[o]?a=o:i=o+1}if(s=e[i],r=e[i-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,r,s)}return this.interpolate_(i,r,t,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,i=this.sampleValues,s=this.valueSize,r=t*s;for(let a=0;a!==s;++a)e[a]=i[r+a];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Kr=class extends sn{constructor(t,e,i,s){super(t,e,i,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Yo,endingEnd:Yo}}intervalChanged_(t,e,i){let s=this.parameterPositions,r=t-2,a=t+1,o=s[r],l=s[a];if(o===void 0)switch(this.getSettings_().endingStart){case qo:r=t,o=2*e-i;break;case Zo:r=s.length-2,o=e+s[r]-s[r+1];break;default:r=t,o=i}if(l===void 0)switch(this.getSettings_().endingEnd){case qo:a=t,l=2*i-e;break;case Zo:a=1,l=i+s[1]-s[0];break;default:a=t-1,l=e}let c=(i-e)*.5,h=this.valueSize;this._weightPrev=c/(e-o),this._weightNext=c/(l-i),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(t,e,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,p=this._weightNext,g=(i-e)/(s-e),x=g*g,m=x*g,f=-d*m+2*d*x-d*g,v=(1+d)*m+(-1.5-2*d)*x+(-.5+d)*g+1,b=(-1-p)*m+(1.5+p)*x+.5*g,y=p*m-p*x;for(let A=0;A!==o;++A)r[A]=f*a[h+A]+v*a[c+A]+b*a[l+A]+y*a[u+A];return r}},Qr=class extends sn{constructor(t,e,i,s){super(t,e,i,s)}interpolate_(t,e,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=(i-e)/(s-e),u=1-h;for(let d=0;d!==o;++d)r[d]=a[c+d]*u+a[l+d]*h;return r}},jr=class extends sn{constructor(t,e,i,s){super(t,e,i,s)}interpolate_(t){return this.copySampleValue_(t-1)}},ta=class extends sn{interpolate_(t,e,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this.inTangents,u=this.outTangents;if(!h||!u){let g=(i-e)/(s-e),x=1-g;for(let m=0;m!==o;++m)r[m]=a[c+m]*x+a[l+m]*g;return r}let d=o*2,p=t-1;for(let g=0;g!==o;++g){let x=a[c+g],m=a[l+g],f=p*d+g*2,v=u[f],b=u[f+1],y=t*d+g*2,A=h[y],M=h[y+1],_=sd(i,e,v,A,s);r[g]=Mh(_,x,b,M,m)}return r}};ri=class{constructor(t,e,i,s){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=Gn(e,this.TimeBufferType),this.values=Gn(i,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,i;if(e.toJSON!==this.toJSON)i=e.toJSON(t);else{i={name:t.name,times:Gn(t.times,Array),values:Gn(t.values,Array)};let s=t.getInterpolation();s!==t.DefaultInterpolation&&(i.interpolation=s),Ar(t.settings)&&(i.settings={inTangents:Gn(t.settings.inTangents,Array),outTangents:Gn(t.settings.outTangents,Array)})}return i.type=t.ValueTypeName,i}InterpolantFactoryMethodDiscrete(t){return new jr(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new Qr(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new Kr(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new ta(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case ps:e=this.InterpolantFactoryMethodDiscrete;break;case kr:e=this.InterpolantFactoryMethodLinear;break;case Ir:e=this.InterpolantFactoryMethodSmooth;break;case Xo:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return Ot("KeyframeTrack:",i),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return ps;case this.InterpolantFactoryMethodLinear:return kr;case this.InterpolantFactoryMethodSmooth:return Ir;case this.InterpolantFactoryMethodBezier:return Xo}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let i=0,s=e.length;i!==s;++i)e[i]+=t;Ar(this.settings)&&(Lc(this.settings.inTangents,t),Lc(this.settings.outTangents,t))}return this}scale(t){if(t!==1){let e=this.times;for(let i=0,s=e.length;i!==s;++i)e[i]*=t;Ar(this.settings)&&(Pc(this.settings.inTangents,t),Pc(this.settings.outTangents,t))}return this}trim(t,e){let i=this.times,s=i.length,r=0,a=s-1;for(;r!==s&&i[r]<t;)++r;for(;a!==-1&&i[a]>e;)--a;if(++a,r!==0||a!==s){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=i.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(Nt("KeyframeTrack: Invalid value size in track.",this),t=!1);let i=this.times,s=this.values,r=i.length;r===0&&(Nt("KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==r;o++){let l=i[o];if(typeof l=="number"&&isNaN(l)){Nt("KeyframeTrack: Time is not a valid number.",this,o,l),t=!1;break}if(a!==null&&a>l){Nt("KeyframeTrack: Out of order keys.",this,o,l,a),t=!1;break}a=l}if(s!==void 0&&Iu(s))for(let o=0,l=s.length;o!==l;++o){let c=s[o];if(isNaN(c)){Nt("KeyframeTrack: Value is not a valid number.",this,o,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),i=this.getValueSize(),s=this.getInterpolation()===Ir,r=t.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=t[o],h=t[o+1];if(c!==h&&(o!==1||c!==t[0]))if(s)l=!0;else{let u=o*i,d=u-i,p=u+i;for(let g=0;g!==i;++g){let x=e[u+g];if(x!==e[d+g]||x!==e[p+g]){l=!0;break}}}if(l){if(o!==a){t[a]=t[o];let u=o*i,d=a*i;for(let p=0;p!==i;++p)e[d+p]=e[u+p]}++a}}if(r>0){t[a]=t[r];for(let o=r*i,l=a*i,c=0;c!==i;++c)e[l+c]=e[o+c];++a}return a!==t.length?(this.times=t.slice(0,a),this.values=e.slice(0,a*i)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),i=this.constructor,s=new i(this.name,t,e);return s.createInterpolant=this.createInterpolant,Ar(this.settings)&&(s.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),s}};ri.prototype.ValueTypeName="";ri.prototype.TimeBufferType=Float32Array;ri.prototype.ValueBufferType=Float32Array;ri.prototype.DefaultInterpolation=kr;rn=class extends ri{constructor(t,e,i){super(t,e,i)}};rn.prototype.ValueTypeName="bool";rn.prototype.ValueBufferType=Array;rn.prototype.DefaultInterpolation=ps;rn.prototype.InterpolantFactoryMethodLinear=void 0;rn.prototype.InterpolantFactoryMethodSmooth=void 0;ea=class extends ri{constructor(t,e,i,s){super(t,e,i,s)}};ea.prototype.ValueTypeName="color";ia=class extends ri{constructor(t,e,i,s){super(t,e,i,s)}};ia.prototype.ValueTypeName="number";na=class extends sn{constructor(t,e,i,s){super(t,e,i,s)}interpolate_(t,e,i,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(i-e)/(s-e),c=t*o;for(let h=c+o;c!==h;c+=4)qe.slerpFlat(r,0,a,c-o,a,c,l);return r}},Ls=class extends ri{constructor(t,e,i,s){super(t,e,i,s)}InterpolantFactoryMethodLinear(t){return new na(this.times,this.values,this.getValueSize(),t)}};Ls.prototype.ValueTypeName="quaternion";Ls.prototype.InterpolantFactoryMethodSmooth=void 0;an=class extends ri{constructor(t,e,i){super(t,e,i)}};an.prototype.ValueTypeName="string";an.prototype.ValueBufferType=Array;an.prototype.DefaultInterpolation=ps;an.prototype.InterpolantFactoryMethodLinear=void 0;an.prototype.InterpolantFactoryMethodSmooth=void 0;sa=class extends ri{constructor(t,e,i,s){super(t,e,i,s)}};sa.prototype.ValueTypeName="vector";ra=class{constructor(t,e,i){let s=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=i,this._abortController=null,this.itemStart=function(h){o++,r===!1&&s.onStart!==void 0&&s.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,s.onProgress!==void 0&&s.onProgress(h,a,o),a===o&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,d=c.length;u<d;u+=2){let p=c[u],g=c[u+1];if(p.global&&(p.lastIndex=0),p.test(h))return g}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},Sh=new ra,aa=class{constructor(t){this.manager=t!==void 0?t:Sh,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let i=this;return new Promise(function(s,r){i.load(t,s,e,r)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}setPriority(t){return this.priority=t,this}setCache(t){return this.cache=t,this}abort(){return this}};aa.DEFAULT_MATERIAL_NAME="__DEFAULT";Ps=class extends Re{static registerNode(t){this.prototype._lightNode=t}constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new zt(t),this.intensity=e}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){let e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,e}},Ds=class extends Ps{constructor(t,e,i){super(t,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(Re.DEFAULT_UP),this.updateMatrix(),this.groundColor=new zt(e)}copy(t,e){return super.copy(t,e),this.groundColor.copy(t.groundColor),this}toJSON(t){let e=super.toJSON(t);return e.object.groundColor=this.groundColor.getHex(),e}},Wo=new le,Dc=new O,Nc=new O,oa=class{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new kt(512,512),this.mapType=je,this.map=null,this.mapPass=null,this.matrix=new le,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new en,this._frameExtents=new kt(1,1),this._viewportCount=1,this._viewports=[new pe(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(t){let e=this.camera;Dc.setFromMatrixPosition(t.matrixWorld),e.position.copy(Dc),Nc.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(Nc),e.updateMatrixWorld(),this._updateMatrix(e,this.matrix,this._frustum)}_updateMatrix(t,e,i,s){Wo.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),i.setFromProjectionMatrix(Wo,t.coordinateSystem,t.reversedDepth);let r=this._frameExtents,a=s?s.z/r.x:1,o=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;t.coordinateSystem===Yn||t.reversedDepth?e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),e.multiply(Wo)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this.mapType=t.mapType,this.biasNode=t.biasNode,this.filterNode=t.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let t={};return t.intensity=this.intensity,t.bias=this.bias,t.normalBias=this.normalBias,t.radius=this.radius,t.autoUpdate=this.autoUpdate,t.blurSamples=this.blurSamples,t.mapSize=this.mapSize.toArray(),t.mapType=this.mapType,t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}},wr=new O,Rr=new qe,Ei=new O,Ns=class extends Re{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new le,this.projectionMatrix=new le,this.projectionMatrixInverse=new le,this.coordinateSystem=li,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(wr,Rr,Ei),Ei.x===1&&Ei.y===1&&Ei.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(wr,Rr,Ei.set(1,1,1)).invert()}updateWorldMatrix(t,e,i=!1){let s=super.updateWorldMatrix(t,e,i);return this.matrixWorld.decompose(wr,Rr,Ei),Ei.x===1&&Ei.y===1&&Ei.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(wr,Rr,Ei.set(1,1,1)).invert(),s}clone(){return new this.constructor().copy(this)}},Qi=new O,Uc=new kt,Fc=new kt,$e=class extends Ns{constructor(t=50,e=1,i=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=i,this.far=s,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=Gr*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(Mo*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return Gr*2*Math.atan(Math.tan(Mo*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,i){Qi.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(Qi.x,Qi.y).multiplyScalar(-t/Qi.z),Qi.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(Qi.x,Qi.y).multiplyScalar(-t/Qi.z)}getViewSize(t,e){return this.getViewBounds(t,Uc,Fc),e.subVectors(Fc,Uc)}setViewOffset(t,e,i,s,r,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(Mo*.5*this.fov)/this.zoom,i=2*e,s=this.aspect*i,r=-.5*s,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*s/l,e-=a.offsetY*i/c,s*=a.width/l,i*=a.height/c}let o=this.filmOffset;o!==0&&(r+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,e,e-i,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}},Us=class extends Ns{constructor(t=-1,e=1,i=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=i,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,i,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=i-t,a=i+t,o=s+e,l=s-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}},Jo=class extends oa{constructor(){super(new Us(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Fs=class extends Ps{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Re.DEFAULT_UP),this.updateMatrix(),this.target=new Re,this.shadow=new Jo}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.shadow=this.shadow.toJSON(),e.object.target=this.target.uuid,e}},Hn=-90,Vn=1,jn=class extends Re{constructor(t,e,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new $e(Hn,Vn,t,e);s.layers=this.layers,this.add(s);let r=new $e(Hn,Vn,t,e);r.layers=this.layers,this.add(r);let a=new $e(Hn,Vn,t,e);a.layers=this.layers,this.add(a);let o=new $e(Hn,Vn,t,e);o.layers=this.layers,this.add(o);let l=new $e(Hn,Vn,t,e);l.layers=this.layers,this.add(l);let c=new $e(Hn,Vn,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[i,s,r,a,o,l]=e;for(let c of e)this.remove(c);if(t===li)i.up.set(0,1,0),i.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===Yn)i.up.set(0,-1,0),i.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:s}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,h]=this.children,u=t.getRenderTarget(),d=t.getActiveCubeFace(),p=t.getActiveMipmapLevel(),g=t.xr.enabled;t.xr.enabled=!1;let x=i.texture.mipmapsAutoUpdate;i.texture.mipmapsAutoUpdate=!1;let m=!1;t.isWebGLRenderer===!0?m=t.state.buffers.depth.getReversed():m=t.reversedDepthBuffer,t.setRenderTarget(i,0,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,r),t.setRenderTarget(i,1,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(i,2,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(i,3,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(i,4,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),i.texture.mipmapsAutoUpdate=x,t.setRenderTarget(i,5,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(u,d,p),t.xr.enabled=g,i.texture.needsPMREMUpdate=!0}},la=class extends $e{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t,this.perCameraFrustumCulled=!1}},Al="\\[\\]\\.:\\/",rd=new RegExp("["+Al+"]","g"),wl="[^"+Al+"]",ad="[^"+Al.replace("\\.","")+"]",od=/((?:WC+[\/:])*)/.source.replace("WC",wl),ld=/(WCOD+)?/.source.replace("WCOD",ad),cd=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",wl),hd=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",wl),ud=new RegExp("^"+od+ld+cd+hd+"$"),dd=["material","materials","bones","map"],Cr=["__proto__","constructor","prototype"],$o=class{constructor(t,e,i){let s=i||ge.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,s)}getValue(t,e){this.bind();let i=this._targetGroup.nCachedObjects_,s=this._bindings[i];s!==void 0&&s.getValue(t,e)}setValue(t,e){let i=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=i.length;s!==r;++s)i[s].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].unbind()}},ge=class n{constructor(t,e,i){this.path=e,this.parsedPath=i||n.parseTrackName(e),this.node=n.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,i){return t&&t.isAnimationObjectGroup?new n.Composite(t,e,i):new n(t,e,i)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(rd,"")}static parseTrackName(t){let e=ud.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let i={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},s=i.nodeName&&i.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=i.nodeName.substring(s+1);dd.indexOf(r)!==-1&&(i.nodeName=i.nodeName.substring(0,s),i.objectName=r)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return i}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let i=t.skeleton.getBoneByName(e);if(i!==void 0)return i}if(t.children){let i=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===e||o.uuid===e)return o;let l=i(o.children);if(l)return l}return null},s=i(t.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)t[e++]=i[s]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,i=e.objectName,s=e.propertyName,r=e.propertyIndex;if(t||(t=n.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){Ot("PropertyBinding: No target node found for track: "+this.path+".");return}if(Cr.includes(i)||Cr.includes(e.objectIndex)||Cr.includes(s)||Cr.includes(r)){Nt("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(i){let c=e.objectIndex;switch(i){case"materials":if(!t.material){Nt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){Nt("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){Nt("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===c){c=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){Nt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){Nt("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[i]===void 0){Nt("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[i]}if(c!==void 0){if(t[c]===void 0){Nt("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let a=t[s];if(a===void 0){let c=e.nodeName;Nt("PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",t);return}let o=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?o=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!t.geometry){Nt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){Nt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[r]!==void 0&&(r=t.morphTargetDictionary[r])}if(a[r]===void 0){Nt("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",t);return}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};ge.Composite=$o;ge.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};ge.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};ge.prototype.GetterByBindingType=[ge.prototype._getValue_direct,ge.prototype._getValue_array,ge.prototype._getValue_arrayElement,ge.prototype._getValue_toArray];ge.prototype.SetterByBindingTypeAndVersioning=[[ge.prototype._setValue_direct,ge.prototype._setValue_direct_setNeedsUpdate,ge.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[ge.prototype._setValue_array,ge.prototype._setValue_array_setNeedsUpdate,ge.prototype._setValue_array_setMatrixWorldNeedsUpdate],[ge.prototype._setValue_arrayElement,ge.prototype._setValue_arrayElement_setNeedsUpdate,ge.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[ge.prototype._setValue_fromArray,ge.prototype._setValue_fromArray_setNeedsUpdate,ge.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];Ag=new Float32Array(1),Dl=class Dl{constructor(t,e,i,s){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,i,s)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let i=0;i<4;i++)this.elements[i]=t[i+e];return this}set(t,e,i,s){let r=this.elements;return r[0]=t,r[2]=e,r[1]=i,r[3]=s,this}};Dl.prototype.isMatrix2=!0;Ko=Dl;typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?Ot("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188")});function Wh(){let n=null,t=!1,e=null,i=null;function s(r,a){i=n.requestAnimationFrame(s),e(r,a)}return{start:function(){t!==!0&&e!==null&&n!==null&&(i=n.requestAnimationFrame(s),t=!0)},stop:function(){n!==null&&n.cancelAnimationFrame(i),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){n=r}}}function md(n){let t=new WeakMap;function e(l,c){let h=l.array,u=l.usage,d=h.byteLength,p=n.createBuffer();n.bindBuffer(c,p),n.bufferData(c,h,u),l.onUploadCallback();let g;if(h instanceof Float32Array)g=n.FLOAT;else if(typeof Float16Array<"u"&&h instanceof Float16Array)g=n.HALF_FLOAT;else if(h instanceof Uint16Array)g=n.UNSIGNED_SHORT;else if(h instanceof Int16Array)g=n.SHORT;else if(h instanceof Uint32Array)g=n.UNSIGNED_INT;else if(h instanceof Int32Array)g=n.INT;else if(h instanceof Int8Array)g=n.BYTE;else if(h instanceof Uint8Array)g=n.UNSIGNED_BYTE;else if(h instanceof Uint8ClampedArray)g=n.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+h);return{buffer:p,type:g,bytesPerElement:h.BYTES_PER_ELEMENT,version:l.version,size:d}}function i(l,c,h){let u=c.array,d=c.updateRanges;if(n.bindBuffer(h,l),d.length===0)n.bufferSubData(h,0,u);else{d.sort(s);let p=0;for(let g=1;g<d.length;g++){let x=d[p],m=d[g];m.start<=x.start+x.count+1?x.count=Math.max(x.count,m.start+m.count-x.start):(++p,d[p]=m)}d.length=p+1;for(let g=0,x=d.length;g<x;g++){let m=d[g];n.bufferSubData(h,m.start*u.BYTES_PER_ELEMENT,u,m.start,m.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),t.get(l)}function a(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=t.get(l);c&&(n.deleteBuffer(c.buffer),t.delete(l))}function o(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let u=t.get(l);(!u||u.version<l.version)&&t.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let h=t.get(l);if(h===void 0)t.set(l,e(l,c));else if(h.version<l.version){if(h.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(h.buffer,l,c),h.version=l.version}}return{get:r,remove:a,update:o}}function to(n,t,e){return new $s(n,{minFilter:Tn,generateMipmaps:t,type:yi,colorSpace:ms,depthBuffer:e})}function rs(n,t,e){return new hi({name:n,uniforms:t,vertexShader:Yt.cube_vert,fragmentShader:e,side:Be,blending:bn,depthTest:!1,depthWrite:!1})}function bh(n){return rs(n+"EquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function Eh(n){return rs(n+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}function Qp(){return rs("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

		#include <common>

		uniform samplerCube envMap;
		uniform float falloff;
		uniform float level;
		uniform int sourceSize;
		uniform int radius;

		varying vec3 vWorldDirection;

		// The texels of a cube map get smaller towards the edges of a face.
		// Taps read a coarser level there, so that they do not skip texels.
		vec3 sampleSource( vec3 tap ) {

			vec3 a = abs( tap );

			float m = max( a.x, max( a.y, a.z ) );

			return textureLod( envMap, tap, m < 1.0 ? level - 2.0 * log2( m ) : level ).rgb;

		}

		void main() {

			vec3 direction = normalize( vWorldDirection );
			float spacing = 2.0 / float( sourceSize );
			vec3 color = vec3( 0.0 );
			float weightSum = 0.0;

			if ( radius > 0 ) {

				vec3 up = abs( direction.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, direction ) );
				vec3 bitangent = cross( direction, tangent );

				// Weight tangent-plane taps by angular Gaussian and solid angle.
				// Uniform bounds prevent loop unrolling.
				int radius2 = radius * radius;

				for ( int i = - radius; i <= radius; i ++ ) {

					int jMax = int( sqrt( float( radius2 - i * i ) + 0.5 ) );
					float ox = float( i ) * spacing;
					vec3 row = direction + ox * tangent;

					for ( int j = 0; j <= jMax; j ++ ) {

						float oy = float( j ) * spacing;
						float r2 = ox * ox + oy * oy;
						float theta = atan( sqrt( r2 ) );
						float invR = inversesqrt( 1.0 + r2 );
						float weight = exp( falloff * theta * theta ) * invR * invR * invR;
						vec3 dy = oy * bitangent;

						color += weight * sampleSource( row + dy );
						weightSum += weight;

						// Mirrored taps share Gaussian and solid angle weights.
						if ( j > 0 ) {

							color += weight * sampleSource( row - dy );
							weightSum += weight;

						}

					}

				}

			} else {

				// Wide blurs pair every texel of the source with its antipode.
				for ( int axis = 0; axis < 3; axis ++ ) {

					for ( int y = 0; y < sourceSize; y ++ ) {

						for ( int x = 0; x < sourceSize; x ++ ) {

							vec2 st = ( vec2( float( x ), float( y ) ) + 0.5 ) * spacing - 1.0;

							vec3 d = axis == 0 ? vec3( 1.0, st ) : axis == 1 ? vec3( st.x, 1.0, st.y ) : vec3( st, 1.0 );
							float r2 = dot( d, d );
							float solidAngle = inversesqrt( r2 * r2 * r2 );
							float theta = acos( clamp( dot( direction, d * inversesqrt( r2 ) ), - 1.0, 1.0 ) );
							float weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, d, level ).rgb;
							weightSum += weight;

							theta = PI - theta;
							weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, - d, level ).rgb;
							weightSum += weight;

						}

					}

				}

			}

			gl_FragColor = vec4( color / weightSum, 1.0 );

		}
	`)}function tm(n,t,e,i,s,r){let a=new zt(0),o=s===!0?0:1,l,c,h=null,u=0,d=null,p=new WeakMap,g=null;function x(A){let M=A.isScene===!0?A.background:null;if(M&&M.isTexture){let _=M.mapping;(_===Xi||_===ln||_===zs||_===ks)&&A.backgroundBlurriness>0&&M.isPMREMTexture===!1?M=m(A):M=t.get(M)}return M}function m(A){let M=A.background,_=p.get(A);_===void 0&&(_={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){_.texture.removeEventListener("dispose",_.onTextureDispose),_.texture=null,_.renderTarget.dispose(),_.renderTarget=null}},p.set(A,_));let S=A.backgroundBlurriness;if(_.texture!==M||_.version!==M.pmremVersion||_.blurriness!==S){let I=M.image;if(!(I&&(M.isCubeTexture===!0?I.length===6&&I.includes(void 0)===!1:I.height>0)))return null;g===null&&(g=new Ol(n)),_.renderTarget=g.fromTexture(M,S,_.renderTarget),_.texture!==M&&(_.texture!==null&&_.texture.removeEventListener("dispose",_.onTextureDispose),M.addEventListener("dispose",_.onTextureDispose),_.texture=M),_.version=M.pmremVersion,_.blurriness=S}return _.renderTarget.texture}function f(A){let M=!1,_=x(A);_===null?b(a,o):_&&_.isColor&&(b(_,1),M=!0);let S=n.xr.getEnvironmentBlendMode();S==="additive"?e.buffers.color.setClear(0,0,0,1,r):S==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,r),(n.autoClear||M)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),n.clear(n.autoClearColor,n.autoClearDepth,n.autoClearStencil))}function v(A,M){let _=x(M);_&&_.isCubeTexture?(c===void 0&&(c=new Gt(new Ce(1,1,1),new hi({name:"BackgroundCubeMaterial",uniforms:wn(Ni.backgroundCube.uniforms),vertexShader:Ni.backgroundCube.vertexShader,fragmentShader:Ni.backgroundCube.fragmentShader,side:Be,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(S,I,w){this.matrixWorld.copyPosition(w.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(c)),c.material.uniforms.envMap.value=_,c.material.uniforms.backgroundBlurriness.value=M.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=M.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(jp.makeRotationFromEuler(M.backgroundRotation)).transpose(),_.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(Xh),c.material.toneMapped=Kt.getTransfer(_.colorSpace)!==oe,(h!==_||u!==_.version||d!==n.toneMapping)&&(c.material.needsUpdate=!0,h=_,u=_.version,d=n.toneMapping),c.layers.enableAll(),A.unshift(c,c.geometry,c.material,0,0,null)):_&&_.isTexture&&(l===void 0&&(l=new Gt(new Wi(2,2),new hi({name:"BackgroundMaterial",uniforms:wn(Ni.background.uniforms),vertexShader:Ni.background.vertexShader,fragmentShader:Ni.background.fragmentShader,side:on,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l)),l.material.uniforms.t2D.value=_,l.material.uniforms.backgroundIntensity.value=M.backgroundIntensity,l.material.toneMapped=Kt.getTransfer(_.colorSpace)!==oe,_.matrixAutoUpdate===!0&&_.updateMatrix(),l.material.uniforms.uvTransform.value.copy(_.matrix),(h!==_||u!==_.version||d!==n.toneMapping)&&(l.material.needsUpdate=!0,h=_,u=_.version,d=n.toneMapping),l.layers.enableAll(),A.unshift(l,l.geometry,l.material,0,0,null))}function b(A,M){A.getRGB(Ka,Tl(n)),e.buffers.color.setClear(Ka.r,Ka.g,Ka.b,M,r)}function y(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),p=new WeakMap,g!==null&&(g.dispose(),g=null)}return{getClearColor:function(){return a},setClearColor:function(A,M=1){a.set(A),o=M,b(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(A){o=A,b(a,o)},render:f,addToRenderList:v,dispose:y}}function em(n,t){let e=n.getParameter(n.MAX_VERTEX_ATTRIBS),i={},s=d(null),r=s,a=!1;function o(R,P,C,D,N){let k=!1,z=u(R,D,C,P);r!==z&&(r=z,c(r.object)),k=p(R,D,C,N),k&&g(R,D,C,N),N!==null&&t.update(N,n.ELEMENT_ARRAY_BUFFER),(k||a)&&(a=!1,y(R,P,C,D),N!==null&&n.bindBuffer(n.ELEMENT_ARRAY_BUFFER,t.get(N).buffer))}function l(){return n.createVertexArray()}function c(R){return n.bindVertexArray(R)}function h(R){return n.deleteVertexArray(R)}function u(R,P,C,D){let N=D.wireframe===!0,k=i[P.id];k===void 0&&(k={},i[P.id]=k);let z=R.isInstancedMesh===!0?R.id:0,X=k[z];X===void 0&&(X={},k[z]=X);let G=X[C.id];G===void 0&&(G={},X[C.id]=G);let Y=G[N];return Y===void 0&&(Y=d(l()),G[N]=Y),Y}function d(R){let P=[],C=[],D=[];for(let N=0;N<e;N++)P[N]=0,C[N]=0,D[N]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:P,enabledAttributes:C,attributeDivisors:D,object:R,attributes:{},index:null}}function p(R,P,C,D){let N=r.attributes,k=P.attributes,z=0,X=C.getAttributes();for(let G in X)if(X[G].location>=0){let et=N[G],ot=k[G];if(ot===void 0&&(G==="instanceMatrix"&&R.instanceMatrix&&(ot=R.instanceMatrix),G==="instanceColor"&&R.instanceColor&&(ot=R.instanceColor)),et===void 0||et.attribute!==ot||ot&&et.data!==ot.data)return!0;z++}return r.attributesNum!==z||r.index!==D}function g(R,P,C,D){let N={},k=P.attributes,z=0,X=C.getAttributes();for(let G in X)if(X[G].location>=0){let et=k[G];et===void 0&&(G==="instanceMatrix"&&R.instanceMatrix&&(et=R.instanceMatrix),G==="instanceColor"&&R.instanceColor&&(et=R.instanceColor));let ot={};ot.attribute=et,et&&et.data&&(ot.data=et.data),N[G]=ot,z++}r.attributes=N,r.attributesNum=z,r.index=D}function x(){let R=r.newAttributes;for(let P=0,C=R.length;P<C;P++)R[P]=0}function m(R){f(R,0)}function f(R,P){let C=r.newAttributes,D=r.enabledAttributes,N=r.attributeDivisors;C[R]=1,D[R]===0&&(n.enableVertexAttribArray(R),D[R]=1),N[R]!==P&&(n.vertexAttribDivisor(R,P),N[R]=P)}function v(){let R=r.newAttributes,P=r.enabledAttributes;for(let C=0,D=P.length;C<D;C++)P[C]!==R[C]&&(n.disableVertexAttribArray(C),P[C]=0)}function b(R,P,C,D,N,k,z){z===!0?n.vertexAttribIPointer(R,P,C,N,k):n.vertexAttribPointer(R,P,C,D,N,k)}function y(R,P,C,D){x();let N=D.attributes,k=C.getAttributes(),z=P.defaultAttributeValues;for(let X in k){let G=k[X];if(G.location>=0){let Y=N[X];if(Y===void 0&&(X==="instanceMatrix"&&R.instanceMatrix&&(Y=R.instanceMatrix),X==="instanceColor"&&R.instanceColor&&(Y=R.instanceColor)),Y!==void 0){let et=Y.normalized,ot=Y.itemSize,It=t.get(Y);if(It===void 0)continue;let Z=It.buffer,st=It.type,ht=It.bytesPerElement,ft=st===n.INT||st===n.UNSIGNED_INT||Y.gpuType===da;if(Y.isInterleavedBufferAttribute){let at=Y.data,St=at.isInterleavedBuffer===!0?at.stride:at.itemSize,Jt=Y.offset;if(at.isInstancedInterleavedBuffer||at.isInstancedBufferAttribute){for(let wt=0;wt<G.locationSize;wt++)f(G.location+wt,at.meshPerAttribute);R.isInstancedMesh!==!0&&D._maxInstanceCount===void 0&&(D._maxInstanceCount=at.meshPerAttribute*at.count)}else for(let wt=0;wt<G.locationSize;wt++)m(G.location+wt);n.bindBuffer(n.ARRAY_BUFFER,Z);for(let wt=0;wt<G.locationSize;wt++)b(G.location+wt,ot/G.locationSize,st,et,St*ht,(Jt+ot/G.locationSize*wt)*ht,ft)}else{if(Y.isInstancedBufferAttribute){for(let at=0;at<G.locationSize;at++)f(G.location+at,Y.meshPerAttribute);R.isInstancedMesh!==!0&&D._maxInstanceCount===void 0&&(D._maxInstanceCount=Y.meshPerAttribute*Y.count)}else for(let at=0;at<G.locationSize;at++)m(G.location+at);n.bindBuffer(n.ARRAY_BUFFER,Z);for(let at=0;at<G.locationSize;at++)b(G.location+at,ot/G.locationSize,st,et,ot*ht,ot/G.locationSize*at*ht,ft)}}else if(z!==void 0){let et=z[X];if(et!==void 0)switch(et.length){case 2:n.vertexAttrib2fv(G.location,et);break;case 3:n.vertexAttrib3fv(G.location,et);break;case 4:n.vertexAttrib4fv(G.location,et);break;default:n.vertexAttrib1fv(G.location,et)}}}}v()}function A(){I();for(let R in i){let P=i[R];for(let C in P){let D=P[C];for(let N in D){let k=D[N];for(let z in k)h(k[z].object),delete k[z];delete D[N]}}delete i[R]}}function M(R){if(i[R.id]===void 0)return;let P=i[R.id];for(let C in P){let D=P[C];for(let N in D){let k=D[N];for(let z in k)h(k[z].object),delete k[z];delete D[N]}}delete i[R.id]}function _(R){for(let P in i){let C=i[P];for(let D in C){let N=C[D];if(N[R.id]===void 0)continue;let k=N[R.id];for(let z in k)h(k[z].object),delete k[z];delete N[R.id]}}}function S(R){for(let P in i){let C=i[P],D=R.isInstancedMesh===!0?R.id:0,N=C[D];if(N!==void 0){for(let k in N){let z=N[k];for(let X in z)h(z[X].object),delete z[X];delete N[k]}delete C[D],Object.keys(C).length===0&&delete i[P]}}}function I(){w(),a=!0,r!==s&&(r=s,c(r.object))}function w(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:I,resetDefaultState:w,dispose:A,releaseStatesOfGeometry:M,releaseStatesOfObject:S,releaseStatesOfProgram:_,initAttributes:x,enableAttribute:m,disableUnusedAttributes:v}}function im(n,t,e){let i;function s(l){i=l}function r(l,c){n.drawArrays(i,l,c),e.update(c,i,1)}function a(l,c,h){h!==0&&(n.drawArraysInstanced(i,l,c,h),e.update(c,i,h))}function o(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,c,0,h);let d=0;for(let p=0;p<h;p++)d+=c[p];e.update(d,i,1)}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function nm(n,t,e,i){let s;function r(){if(s!==void 0)return s;if(t.has("EXT_texture_filter_anisotropic")===!0){let _=t.get("EXT_texture_filter_anisotropic");s=n.getParameter(_.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(_){return!(_!==Mi&&i.convert(_)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(_){let S=_===yi&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(_!==je&&_!==ai&&!S&&i.convert(_)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_TYPE))}function l(_){if(_==="highp"){if(n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.HIGH_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.HIGH_FLOAT).precision>0)return"highp";_="mediump"}return _==="mediump"&&n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.MEDIUM_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp",h=l(c);h!==c&&(Ot("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let u=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),d=e.logarithmicDepthBuffer===!0&&u===!1;e.reversedDepthBuffer===!0&&u===!1&&Ot("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),e.logarithmicDepthBuffer===!0&&u===!0&&Ot("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let p=n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),g=n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS),x=n.getParameter(n.MAX_TEXTURE_SIZE),m=n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),f=n.getParameter(n.MAX_VERTEX_ATTRIBS),v=n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),b=n.getParameter(n.MAX_VARYING_VECTORS),y=n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),A=n.getParameter(n.MAX_SAMPLES),M=n.getParameter(n.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:u,maxTextures:p,maxVertexTextures:g,maxTextureSize:x,maxCubemapSize:m,maxAttributes:f,maxVertexUniforms:v,maxVaryings:b,maxFragmentUniforms:y,maxSamples:A,samples:M}}function sm(n){let t=this,e=null,i=0,s=!1,r=!1,a=new xi,o=new Bt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,d){let p=u.length!==0||d||i!==0||s;return s=d,i=u.length,p},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,d){e=h(u,d,0)},this.setState=function(u,d,p){let g=u.clippingPlanes,x=u.clipIntersection,m=u.clipShadows,f=n.get(u);if(!s||g===null||g.length===0||r&&!m)r?h(null):c();else{let v=r?0:i,b=v*4,y=f.clippingState||null;l.value=y,y=h(g,d,b,p);for(let A=0;A!==b;++A)y[A]=e[A];f.clippingState=y,this.numIntersection=x?this.numPlanes:0,this.numPlanes+=v}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=i>0),t.numPlanes=i,t.numIntersection=0}function h(u,d,p,g){let x=u!==null?u.length:0,m=null;if(x!==0){if(m=l.value,g!==!0||m===null){let f=p+x*4,v=d.matrixWorldInverse;o.getNormalMatrix(v),(m===null||m.length<f)&&(m=new Float32Array(f));for(let b=0,y=p;b!==x;++b,y+=4)a.copy(u[b]).applyMatrix4(v,o),a.normal.toArray(m,y),m[y+3]=a.constant}l.value=m,l.needsUpdate=!0}return t.numPlanes=x,t.numIntersection=0,m}}function hm(){return rs("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${Yh}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function um(){return rs("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:qh}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function dm(){return rs("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${am}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function fm(n){let t=new WeakMap,e=new WeakMap,i=null;function s(d,p=!1){return d==null?null:p?a(d):r(d)}function r(d){if(d&&d.isTexture){let p=d.mapping;if(p===zs||p===ks)if(t.has(d)){let g=t.get(d).texture;return o(g,d.mapping)}else{let g=d.image;if(g&&g.height>0){let x=new $s(g.height);return x.fromEquirectangularTexture(n,d),t.set(d,x),d.addEventListener("dispose",c),o(x.texture,d.mapping)}else return null}}return d}function a(d){if(d&&d.isTexture&&d.isPMREMTexture!==!0){let p=d.mapping,g=p===zs||p===ks,x=p===Xi||p===ln;if(g||x){let m=e.get(d),f=m!==void 0?m.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==f)return i===null&&(i=new ss(n)),m=g?i.fromEquirectangular(d,m):i.fromCubemap(d,m),m.texture.pmremVersion=d.pmremVersion,e.set(d,m),m.texture;if(m!==void 0)return m.texture;{let v=d.image;return g&&v&&v.height>0||x&&v&&l(v)?(i===null&&(i=new ss(n)),m=g?i.fromEquirectangular(d):i.fromCubemap(d),m.texture.pmremVersion=d.pmremVersion,e.set(d,m),d.addEventListener("dispose",h),m.texture):null}}}return d}function o(d,p){return p===zs?d.mapping=Xi:p===ks&&(d.mapping=ln),d}function l(d){let p=0,g=6;for(let x=0;x<g;x++)d[x]!==void 0&&p++;return p===g}function c(d){let p=d.target;p.removeEventListener("dispose",c);let g=t.get(p);g!==void 0&&(t.delete(p),g.dispose())}function h(d){let p=d.target;p.removeEventListener("dispose",h);let g=e.get(p);g!==void 0&&(e.delete(p),g.dispose())}function u(){t=new WeakMap,e=new WeakMap,i!==null&&(i.dispose(),i=null)}return{get:s,dispose:u}}function pm(n){let t={};function e(i){if(t[i]!==void 0)return t[i];let s=n.getExtension(i);return t[i]=s,s}return{has:function(i){return e(i)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(i){let s=e(i);return s===null&&Ai("WebGLRenderer: "+i+" extension not supported."),s}}}function mm(n,t,e,i){let s={},r=new WeakMap,a=new FinalizationRegistry(g=>delete s[g]);function o(g){l(g.target)}function l(g){g.index!==null&&t.remove(g.index);for(let m in g.attributes)t.remove(g.attributes[m]);g.removeEventListener("dispose",o),delete s[g.id],a.unregister(g);let x=r.get(g);x&&(t.remove(x),r.delete(g)),i.releaseStatesOfGeometry(g),g.isInstancedBufferGeometry===!0&&delete g._maxInstanceCount,e.memory.geometries--}function c(g,x){return s[x.id]!==void 0||(x.addEventListener("dispose",o),s[x.id]=new WeakRef(x),a.register(x,x.id,x),e.memory.geometries++),x}function h(g){let x=g.attributes;for(let m in x)t.update(x[m],n.ARRAY_BUFFER)}function u(g){let x=g.index,m=g.attributes.position,f=0;if(m===void 0)return;let v=x!==null?x.count:m.count-1,b=m.count>=65535?bs:Ss,y=new b(Math.ceil(v/3)*6,1),A=y.array;if(x!==null){let _=x.array;f=x.version;for(let S=0,I=0;S<v;S+=3){let w=_[S+0],R=_[S+1],P=_[S+2];A[I++]=w,A[I++]=R,A[I++]=R,A[I++]=P,A[I++]=P,A[I++]=w}}else{f=m.version;for(let _=0,S=0;_<v;_+=3){let I=_+0,w=_+1,R=_+2;A[S++]=I,A[S++]=w,A[S++]=w,A[S++]=R,A[S++]=R,A[S++]=I}}y.version=f;let M=r.get(g);M&&t.remove(M),r.set(g,y)}function d(g){let x=r.get(g);if(x){let m=g.index;m!==null&&x.version<m.version&&u(g)}else u(g);return r.get(g)}function p(){for(let g in s){let x=s[g].deref();x!==void 0&&l(x)}}return{get:c,update:h,getWireframeAttribute:d,dispose:p}}function gm(n,t,e){let i;function s(u){i=u}let r,a;function o(u){r=u.type,a=u.bytesPerElement}function l(u,d){n.drawElements(i,d,r,u*a),e.update(d,i,1)}function c(u,d,p){p!==0&&(n.drawElementsInstanced(i,d,r,u*a,p),e.update(d,i,p))}function h(u,d,p){if(p===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,d,0,r,u,0,p);let x=0;for(let m=0;m<p;m++)x+=d[m];e.update(x,i,1)}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function _m(n){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,a,o){switch(e.calls++,a){case n.TRIANGLES:e.triangles+=o*(r/3);break;case n.LINES:e.lines+=o*(r/2);break;case n.LINE_STRIP:e.lines+=o*(r-1);break;case n.LINE_LOOP:e.lines+=o*r;break;case n.POINTS:e.points+=o*r;break;default:Nt("WebGLInfo: Unknown draw mode:",a);break}}function s(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:s,update:i}}function xm(n,t,e){let i=new WeakMap,s=new pe;function r(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=h!==void 0?h.length:0,d=i.get(o);if(d===void 0||d.count!==u){let I=function(){_.dispose(),i.delete(o),o.removeEventListener("dispose",I)};d!==void 0&&d.texture.dispose();let p=o.morphAttributes.position!==void 0,g=o.morphAttributes.normal!==void 0,x=o.morphAttributes.color!==void 0,m=o.morphAttributes.position||[],f=o.morphAttributes.normal||[],v=o.morphAttributes.color||[],b=0;p===!0&&(b=1),g===!0&&(b=2),x===!0&&(b=3);let y=o.attributes.position.count*b,A=1;y>t.maxTextureSize&&(A=Math.ceil(y/t.maxTextureSize),y=t.maxTextureSize);let M=new Float32Array(y*A*4*u),_=new xs(M,y,A,u);_.type=ai,_.needsUpdate=!0;let S=b*4;for(let w=0;w<u;w++){let R=m[w],P=f[w],C=v[w],D=y*A*4*w;for(let N=0;N<R.count;N++){let k=N*S;p===!0&&(s.fromBufferAttribute(R,N),M[D+k+0]=s.x,M[D+k+1]=s.y,M[D+k+2]=s.z,M[D+k+3]=0),g===!0&&(s.fromBufferAttribute(P,N),M[D+k+4]=s.x,M[D+k+5]=s.y,M[D+k+6]=s.z,M[D+k+7]=0),x===!0&&(s.fromBufferAttribute(C,N),M[D+k+8]=s.x,M[D+k+9]=s.y,M[D+k+10]=s.z,M[D+k+11]=C.itemSize===4?s.w:1)}}d={count:u,texture:_,size:new kt(y,A)},i.set(o,d),o.addEventListener("dispose",I)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(n,"morphTexture",a.morphTexture,e);else{let p=0;for(let x=0;x<c.length;x++)p+=c[x];let g=o.morphTargetsRelative?1:1-p;l.getUniforms().setValue(n,"morphTargetBaseInfluence",g),l.getUniforms().setValue(n,"morphTargetInfluences",c)}l.getUniforms().setValue(n,"morphTargetsTexture",d.texture,e),l.getUniforms().setValue(n,"morphTargetsTextureSize",d.size)}return{update:r}}function vm(n,t,e,i,s){let r=new WeakMap;function a(c){let h=s.render.frame,u=c.geometry,d=t.get(c,u);if(r.get(d)!==h&&(t.update(d),r.set(d,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(e.update(c.instanceMatrix,n.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,n.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let p=c.skeleton;r.get(p)!==h&&(p.update(),r.set(p,h))}return d}function o(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),i.releaseStatesOfObject(h),e.remove(h.instanceMatrix),h.instanceColor!==null&&e.remove(h.instanceColor)}return{update:a,dispose:o}}function Mm(n,t,e,i,s,r){let a=new si(t,e,{type:n,depthBuffer:s,stencilBuffer:r,samples:i?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,h=new Fe;h.setAttribute("position",new ne([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new ne([0,2,0,0,2,0],2));let u=new Zr({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),d=new Gt(h,u),p=new Us(-1,1,1,-1,0,1),g=null,x=null,m=!1,f,v=null,b=[],y=!1,A=performance.now();this.setSize=function(M,_){a.setSize(M,_),o!==null&&o.setSize(M,_),l!==null&&l.setSize(M,_);for(let S=0;S<b.length;S++){let I=b[S];I.setSize&&I.setSize(M,_)}},this.setEffects=function(M){b=M,y=b.length>0&&b[0].isRenderPass===!0;let _=a.width,S=a.height;b.length>0&&o===null&&(o=new si(_,S,{type:yi,depthBuffer:!1,stencilBuffer:!1}),l=new si(_,S,{type:yi,depthBuffer:!1,stencilBuffer:!1}));let I=s===!0&&b.some(w=>w.needsDepthTexture===!0);I!==(a.depthTexture!==null)&&(I===!0&&c===null&&(c=new Vi(_,S),r===!0&&(c.format=Pi,c.type=An)),a.dispose(),a.depthTexture=I?c:null,a.resolveDepthBuffer=I,a.storeMultisampledDepthBuffer=I);for(let w=0;w<b.length;w++){let R=b[w];R.setSize&&R.setSize(_,S),I&&R.needsDepthTexture===!0&&R.setDepthTexture&&R.setDepthTexture(c)}},this.begin=function(M,_){if(m||M.toneMapping===Li&&b.length===0)return!1;if(v=_,_!==null){let S=_.width,I=_.height;(a.width!==S||a.height!==I)&&this.setSize(S,I)}return y===!1&&M.setRenderTarget(a),f=M.toneMapping,M.toneMapping=Li,!0},this.hasRenderPass=function(){return y},this.end=function(M){M.toneMapping=f,m=!0;let _=performance.now(),S=(_-A)/1e3;A=_;let I=a,w=o;for(let R=0;R<b.length;R++){let P=b[R];P.enabled!==!1&&(P.render(M,w,I,S),P.needsSwap!==!1&&(I=w,w=w===o?l:o))}if(g!==M.outputColorSpace||x!==M.toneMapping){g=M.outputColorSpace,x=M.toneMapping,u.defines={},Kt.getTransfer(g)===oe&&(u.defines.SRGB_TRANSFER="");let R=ym[x];R&&(u.defines[R]=""),u.needsUpdate=!0}u.uniforms.tDiffuse.value=I.texture,M.setRenderTarget(v),M.render(d,p),v=null,m=!1},this.isCompositing=function(){return m},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),h.dispose(),u.dispose()}}function as(n,t,e){let i=n[0];if(i<=0||i>0)return n;let s=t*e,r=wh[s];if(r===void 0&&(r=new Float32Array(s),wh[s]=r),t!==0){i.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=e,n[a].toArray(r,o)}return r}function Ie(n,t){if(n.length!==t.length)return!1;for(let e=0,i=n.length;e<i;e++)if(n[e]!==t[e])return!1;return!0}function Le(n,t){for(let e=0,i=t.length;e<i;e++)n[e]=t[e]}function io(n,t){let e=Rh[t];e===void 0&&(e=new Int32Array(t),Rh[t]=e);for(let i=0;i!==t;++i)e[i]=n.allocateTextureUnit();return e}function Sm(n,t){let e=this.cache;e[0]!==t&&(n.uniform1f(this.addr,t),e[0]=t)}function bm(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(n.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Ie(e,t))return;n.uniform2fv(this.addr,t),Le(e,t)}}function Em(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(n.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(n.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(Ie(e,t))return;n.uniform3fv(this.addr,t),Le(e,t)}}function Tm(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(n.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Ie(e,t))return;n.uniform4fv(this.addr,t),Le(e,t)}}function Am(n,t){let e=this.cache,i=t.elements;if(i===void 0){if(Ie(e,t))return;n.uniformMatrix2fv(this.addr,!1,t),Le(e,t)}else{if(Ie(e,i))return;Lh.set(i),n.uniformMatrix2fv(this.addr,!1,Lh),Le(e,i)}}function wm(n,t){let e=this.cache,i=t.elements;if(i===void 0){if(Ie(e,t))return;n.uniformMatrix3fv(this.addr,!1,t),Le(e,t)}else{if(Ie(e,i))return;Ih.set(i),n.uniformMatrix3fv(this.addr,!1,Ih),Le(e,i)}}function Rm(n,t){let e=this.cache,i=t.elements;if(i===void 0){if(Ie(e,t))return;n.uniformMatrix4fv(this.addr,!1,t),Le(e,t)}else{if(Ie(e,i))return;Ch.set(i),n.uniformMatrix4fv(this.addr,!1,Ch),Le(e,i)}}function Cm(n,t){let e=this.cache;t=Number(t),e[0]!==t&&(n.uniform1i(this.addr,t),e[0]=t)}function Im(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(n.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Ie(e,t))return;n.uniform2iv(this.addr,t),Le(e,t)}}function Lm(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(n.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Ie(e,t))return;n.uniform3iv(this.addr,t),Le(e,t)}}function Pm(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(n.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Ie(e,t))return;n.uniform4iv(this.addr,t),Le(e,t)}}function Dm(n,t){let e=this.cache;e[0]!==t&&(n.uniform1ui(this.addr,t),e[0]=t)}function Nm(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(n.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Ie(e,t))return;n.uniform2uiv(this.addr,t),Le(e,t)}}function Um(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(n.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Ie(e,t))return;n.uniform3uiv(this.addr,t),Le(e,t)}}function Fm(n,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(n.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Ie(e,t))return;n.uniform4uiv(this.addr,t),Le(e,t)}}function no(n){return n.version===0&&(n.compareFunction=Ml,n.needsUpdate=!0),n}function Om(n,t,e){let i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_2D_SHADOW?r=no(Jh):r=Zh,e.setTexture2D(t||r,s)}function Bm(n,t,e){let i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),e.setTexture3D(t||Qh,s)}function zm(n,t,e){let i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_CUBE_SHADOW?r=no($h):r=jh,e.setTextureCube(t||r,s)}function km(n,t,e){let i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),e.setTexture2DArray(t||Kh,s)}function Gm(n){switch(n){case 5126:return Sm;case 35664:return bm;case 35665:return Em;case 35666:return Tm;case 35674:return Am;case 35675:return wm;case 35676:return Rm;case 5124:case 35670:return Cm;case 35667:case 35671:return Im;case 35668:case 35672:return Lm;case 35669:case 35673:return Pm;case 5125:return Dm;case 36294:return Nm;case 36295:return Um;case 36296:return Fm;case 35678:case 36198:case 36298:case 36306:case 35682:return Om;case 35679:case 36299:case 36307:return Bm;case 35680:case 36300:case 36308:case 36293:return zm;case 36289:case 36303:case 36311:case 36292:return km}}function Hm(n,t){n.uniform1fv(this.addr,t)}function Vm(n,t){let e=as(t,this.size,2);n.uniform2fv(this.addr,e)}function Wm(n,t){let e=as(t,this.size,3);n.uniform3fv(this.addr,e)}function Xm(n,t){let e=as(t,this.size,4);n.uniform4fv(this.addr,e)}function Ym(n,t){let e=as(t,this.size,4);n.uniformMatrix2fv(this.addr,!1,e)}function qm(n,t){let e=as(t,this.size,9);n.uniformMatrix3fv(this.addr,!1,e)}function Zm(n,t){let e=as(t,this.size,16);n.uniformMatrix4fv(this.addr,!1,e)}function Jm(n,t){n.uniform1iv(this.addr,t)}function $m(n,t){n.uniform2iv(this.addr,t)}function Km(n,t){n.uniform3iv(this.addr,t)}function Qm(n,t){n.uniform4iv(this.addr,t)}function jm(n,t){n.uniform1uiv(this.addr,t)}function t0(n,t){n.uniform2uiv(this.addr,t)}function e0(n,t){n.uniform3uiv(this.addr,t)}function i0(n,t){n.uniform4uiv(this.addr,t)}function n0(n,t,e){let i=this.cache,s=t.length,r=io(e,s);Ie(i,r)||(n.uniform1iv(this.addr,r),Le(i,r));let a;this.type===n.SAMPLER_2D_SHADOW?a=no(Jh):a=Zh;for(let o=0;o!==s;++o)e.setTexture2D(t[o]||a,r[o])}function s0(n,t,e){let i=this.cache,s=t.length,r=io(e,s);Ie(i,r)||(n.uniform1iv(this.addr,r),Le(i,r));for(let a=0;a!==s;++a)e.setTexture3D(t[a]||Qh,r[a])}function r0(n,t,e){let i=this.cache,s=t.length,r=io(e,s);Ie(i,r)||(n.uniform1iv(this.addr,r),Le(i,r));let a;this.type===n.SAMPLER_CUBE_SHADOW?a=no($h):a=jh;for(let o=0;o!==s;++o)e.setTextureCube(t[o]||a,r[o])}function a0(n,t,e){let i=this.cache,s=t.length,r=io(e,s);Ie(i,r)||(n.uniform1iv(this.addr,r),Le(i,r));for(let a=0;a!==s;++a)e.setTexture2DArray(t[a]||Kh,r[a])}function o0(n){switch(n){case 5126:return Hm;case 35664:return Vm;case 35665:return Wm;case 35666:return Xm;case 35674:return Ym;case 35675:return qm;case 35676:return Zm;case 5124:case 35670:return Jm;case 35667:case 35671:return $m;case 35668:case 35672:return Km;case 35669:case 35673:return Qm;case 5125:return jm;case 36294:return t0;case 36295:return e0;case 36296:return i0;case 35678:case 36198:case 36298:case 36306:case 35682:return n0;case 35679:case 36299:case 36307:return s0;case 35680:case 36300:case 36308:case 36293:return r0;case 36289:case 36303:case 36311:case 36292:return a0}}function Ph(n,t){n.seq.push(t),n.map[t.id]=t}function l0(n,t,e){let i=n.name,s=i.length;for(Ul.lastIndex=0;;){let r=Ul.exec(i),a=Ul.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===s){Ph(e,c===void 0?new Bl(o,n,t):new zl(o,n,t));break}else{let u=e.map[o];u===void 0&&(u=new kl(o),Ph(e,u)),e=u}}}function Dh(n,t,e){let i=n.createShader(t);return n.shaderSource(i,e),n.compileShader(i),i}function u0(n,t){let e=n.split(`
`),i=[],s=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let a=s;a<r;a++){let o=a+1;i.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return i.join(`
`)}function d0(n){Kt._getMatrix(Nh,Kt.workingColorSpace,n);let t=`mat3( ${Nh.elements.map(e=>e.toFixed(4))} )`;switch(Kt.getTransfer(n)){case gs:return[t,"LinearTransferOETF"];case oe:return[t,"sRGBTransferOETF"];default:return Ot("WebGLProgram: Unsupported color space: ",n),[t,"LinearTransferOETF"]}}function Uh(n,t,e){let i=n.getShaderParameter(t,n.COMPILE_STATUS),r=(n.getShaderInfoLog(t)||"").trim();if(i&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return e.toUpperCase()+`

`+r+`

`+u0(n.getShaderSource(t),o)}else return r}function f0(n,t){let e=d0(t);return[`vec4 ${n}( vec4 value ) {`,`	return ${e[1]}( vec4( ${e[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}function m0(n,t){let e=p0[t];return e===void 0?(Ot("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+n+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+n+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}function g0(){Kt.getLuminanceCoefficients(Qa);let n=Qa.x.toFixed(4),t=Qa.y.toFixed(4),e=Qa.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${n}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function _0(n){return[n.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",n.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Js).join(`
`)}function x0(n){let t=[];for(let e in n){let i=n[e];i!==!1&&t.push("#define "+e+" "+i)}return t.join(`
`)}function v0(n,t){let e={},i=n.getProgramParameter(t,n.ACTIVE_ATTRIBUTES);for(let s=0;s<i;s++){let r=n.getActiveAttrib(t,s),a=r.name,o=1;r.type===n.FLOAT_MAT2&&(o=2),r.type===n.FLOAT_MAT3&&(o=3),r.type===n.FLOAT_MAT4&&(o=4),e[a]={type:r.type,location:n.getAttribLocation(t,a),locationSize:o}}return e}function Js(n){return n!==""}function Fh(n,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return n.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function Oh(n,t){return n.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}function Gl(n){return n.replace(y0,M0)}function M0(n,t){let e=Yt[t];if(e===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");return Gl(e)}function Bh(n){return n.replace(S0,b0)}function b0(n,t,e,i){let s="";for(let r=parseInt(t);r<parseInt(e);r++)s+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function zh(n){let t=`precision ${n.precision} float;
	precision ${n.precision} int;
	precision ${n.precision} sampler2D;
	precision ${n.precision} samplerCube;
	precision ${n.precision} sampler3D;
	precision ${n.precision} sampler2DArray;
	precision ${n.precision} sampler2DShadow;
	precision ${n.precision} samplerCubeShadow;
	precision ${n.precision} sampler2DArrayShadow;
	precision ${n.precision} isampler2D;
	precision ${n.precision} isampler3D;
	precision ${n.precision} isamplerCube;
	precision ${n.precision} isampler2DArray;
	precision ${n.precision} usampler2D;
	precision ${n.precision} usampler3D;
	precision ${n.precision} usamplerCube;
	precision ${n.precision} usampler2DArray;
	`;return n.precision==="highp"?t+=`
#define HIGH_PRECISION`:n.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:n.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}function T0(n){return E0[n.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}function w0(n){return n.envMap===!1?"ENVMAP_MODE_REFLECTION":A0[n.envMapMode]||"ENVMAP_MODE_REFLECTION"}function C0(n){return n.envMap===!1?"ENVMAP_BLENDING_NONE":R0[n.combine]||"ENVMAP_BLENDING_NONE"}function I0(n,t,e,i){let s=n.getContext(),r=e.defines,a=e.vertexShader,o=e.fragmentShader,l=T0(e),c=e.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=w0(e),u=C0(e),d=_0(e),p=x0(r),g=s.createProgram(),x,m,f=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(x=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p].filter(Js).join(`
`),x.length>0&&(x+=`
`),m=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p].filter(Js).join(`
`),m.length>0&&(m+=`
`)):(x=[zh(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+e.diffuseRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Js).join(`
`),m=[zh(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,p,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+u:"",e.envMapPMREM?"#define ENVMAP_MAX_LOD "+e.envMapMaxLod+".0":"",e.envMapPMREM?"#define ENVMAP_SIZE "+e.envMapSize+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==Li?"#define TONE_MAPPING":"",e.toneMapping!==Li?Yt.tonemapping_pars_fragment:"",e.toneMapping!==Li?m0("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",Yt.colorspace_pars_fragment,f0("linearToOutputTexel",e.outputColorSpace),g0(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(Js).join(`
`)),a=Gl(a),a=Fh(a,e),a=Oh(a,e),o=Gl(o),o=Fh(o,e),o=Oh(o,e),a=Bh(a),o=Bh(o),e.isRawShaderMaterial!==!0&&(f=`#version 300 es
`,x=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+x,m=["#define varying in",e.glslVersion===Sl?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===Sl?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);let v=f+x+a,b=f+m+o,y=Dh(s,s.VERTEX_SHADER,v),A=Dh(s,s.FRAGMENT_SHADER,b);s.attachShader(g,y),s.attachShader(g,A),e.index0AttributeName!==void 0?s.bindAttribLocation(g,0,e.index0AttributeName):e.hasPositionAttribute===!0&&s.bindAttribLocation(g,0,"position"),s.linkProgram(g);function M(w){if(n.debug.checkShaderErrors){let R=s.getProgramInfoLog(g)||"",P=s.getShaderInfoLog(y)||"",C=s.getShaderInfoLog(A)||"",D=R.trim(),N=P.trim(),k=C.trim(),z=!0,X=!0;if(s.getProgramParameter(g,s.LINK_STATUS)===!1)if(z=!1,typeof n.debug.onShaderError=="function")n.debug.onShaderError(s,g,y,A);else{let G=Uh(s,y,"vertex"),Y=Uh(s,A,"fragment");Nt("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(g,s.VALIDATE_STATUS)+`

Material Name: `+w.name+`
Material Type: `+w.type+`

Program Info Log: `+D+`
`+G+`
`+Y)}else D!==""?Ot("WebGLProgram: Program Info Log:",D):(N===""||k==="")&&(X=!1);X&&(w.diagnostics={runnable:z,programLog:D,vertexShader:{log:N,prefix:x},fragmentShader:{log:k,prefix:m}})}s.deleteShader(y),s.deleteShader(A),_=new ns(s,g),S=v0(s,g)}let _;this.getUniforms=function(){return _===void 0&&M(this),_};let S;this.getAttributes=function(){return S===void 0&&M(this),S};let I=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return I===!1&&(I=s.getProgramParameter(g,c0)),I},this.destroy=function(){i.releaseStatesOfProgram(this),s.deleteProgram(g),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=h0++,this.cacheKey=t,this.usedTimes=1,this.program=g,this.vertexShader=y,this.fragmentShader=A,this}function P0(n){return n===cn||n===Xs||n===Ys}function D0(n,t,e,i,s,r){let a=new vs,o=new Hl,l=new Set,c=[],h=new Map,u=i.logarithmicDepthBuffer,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function p(_){return l.add(_),_===0?"uv":`uv${_}`}function g(_,S,I,w,R,P){let C=w.fog,D=R.geometry,N=_.isMeshStandardMaterial||_.isMeshLambertMaterial||_.isMeshPhongMaterial?w.environment:null,k=_.isMeshStandardMaterial||_.isMeshLambertMaterial&&!_.envMap||_.isMeshPhongMaterial&&!_.envMap,z=t.get(_.envMap||N,k),X=d[_.type],G=i.precision;_.precision!==null&&(G=i.getMaxPrecision(_.precision),G!==_.precision&&Ot("WebGLProgram.getParameters:",_.precision,"not supported, using",G,"instead."));let Y=D.morphAttributes.position||D.morphAttributes.normal||D.morphAttributes.color,et=Y!==void 0?Y.length:0,ot=0;D.morphAttributes.position!==void 0&&(ot=1),D.morphAttributes.normal!==void 0&&(ot=2),D.morphAttributes.color!==void 0&&(ot=3);let It,Z,st,ht;if(X){let vt=Ni[X];It=vt.vertexShader,Z=vt.fragmentShader}else{It=_.vertexShader,Z=_.fragmentShader;let vt=o.getVertexShaderStage(_),Xt=o.getFragmentShaderStage(_);o.update(_,vt,Xt),st=vt.id,ht=Xt.id}let ft=n.getRenderTarget(),at=n.state.buffers.depth.getReversed(),St=R.isInstancedMesh===!0,Jt=R.isBatchedMesh===!0,wt=!!_.map,jt=!!_.matcap,re=!!z,Ht=re&&z.isPMREMTexture===!0,be=!!_.aoMap,ce=!!_.lightMap,Ne=!!_.bumpMap&&_.wireframe===!1,ae=!!_.normalMap,Pe=!!_.displacementMap,de=!!_.emissiveMap,Rt=!!_.metalnessMap,Wt=!!_.roughnessMap,he=_.anisotropy>0,B=_.clearcoat>0,Me=_.diffuseRoughness>0,ee=_.dispersion>0,qt=_.retroreflectivity>0,ct=_.iridescence>0,xe=_.sheen>0,Pt=_.transmission>0,Ut=he&&!!_.anisotropyMap,L=B&&!!_.clearcoatMap,E=B&&!!_.clearcoatNormalMap,H=B&&!!_.clearcoatRoughnessMap,tt=Me&&!!_.diffuseRoughnessMap,Q=ct&&!!_.iridescenceMap,ut=ct&&!!_.iridescenceThicknessMap,pt=xe&&!!_.sheenColorMap,$=xe&&!!_.sheenRoughnessMap,K=!!_.specularMap,dt=!!_.specularColorMap,bt=!!_.specularIntensityMap,U=Pt&&!!_.transmissionMap,J=Pt&&!!_.thicknessMap,it=!!_.gradientMap,lt=!!_.alphaMap,_t=_.alphaTest>0,xt=!!_.alphaHash,Dt=!!_.extensions,nt=Li;_.toneMapped&&(ft===null||ft.isXRRenderTarget===!0)&&(nt=n.toneMapping);let Vt=Ht?z.isCompressedCubeTexture?z.image[0].mipmaps:z.mipmaps:null,Ct={shaderID:X,shaderType:_.type,shaderName:_.name,vertexShader:It,fragmentShader:Z,defines:_.defines,customVertexShaderID:st,customFragmentShaderID:ht,isRawShaderMaterial:_.isRawShaderMaterial===!0,glslVersion:_.glslVersion,precision:G,batching:Jt,batchingColor:Jt&&R._colorsTexture!==null,instancing:St,instancingColor:St&&R.instanceColor!==null,instancingMorph:St&&R.morphTexture!==null,outputColorSpace:ft===null?n.outputColorSpace:ft.isXRRenderTarget===!0?ft.texture.colorSpace:Kt.workingColorSpace,alphaToCoverage:!!_.alphaToCoverage,map:wt,matcap:jt,envMap:re,envMapMode:re&&z.mapping,envMapPMREM:Ht,envMapMaxLod:Ht?Vt.length-1:null,envMapSize:Ht?Vt[0].width:null,aoMap:be,lightMap:ce,bumpMap:Ne,normalMap:ae,displacementMap:Pe,emissiveMap:de,normalMapObjectSpace:ae&&_.normalMapType===oh,normalMapTangentSpace:ae&&_.normalMapType===Ja,packedNormalMap:ae&&_.normalMapType===Ja&&P0(_.normalMap.format),metalnessMap:Rt,roughnessMap:Wt,anisotropy:he,anisotropyMap:Ut,clearcoat:B,clearcoatMap:L,clearcoatNormalMap:E,clearcoatRoughnessMap:H,diffuseRoughness:Me,diffuseRoughnessMap:tt,dispersion:ee,retroreflection:qt,iridescence:ct,iridescenceMap:Q,iridescenceThicknessMap:ut,sheen:xe,sheenColorMap:pt,sheenRoughnessMap:$,specularMap:K,specularColorMap:dt,specularIntensityMap:bt,transmission:Pt,transmissionMap:U,thicknessMap:J,gradientMap:it,opaque:_.transparent===!1&&_.blending===es&&_.alphaToCoverage===!1,alphaMap:lt,alphaTest:_t,alphaHash:xt,combine:_.combine,mapUv:wt&&p(_.map.channel),aoMapUv:be&&p(_.aoMap.channel),lightMapUv:ce&&p(_.lightMap.channel),bumpMapUv:Ne&&p(_.bumpMap.channel),normalMapUv:ae&&p(_.normalMap.channel),displacementMapUv:Pe&&p(_.displacementMap.channel),emissiveMapUv:de&&p(_.emissiveMap.channel),metalnessMapUv:Rt&&p(_.metalnessMap.channel),roughnessMapUv:Wt&&p(_.roughnessMap.channel),anisotropyMapUv:Ut&&p(_.anisotropyMap.channel),clearcoatMapUv:L&&p(_.clearcoatMap.channel),clearcoatNormalMapUv:E&&p(_.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:H&&p(_.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:tt&&p(_.diffuseRoughnessMap.channel),iridescenceMapUv:Q&&p(_.iridescenceMap.channel),iridescenceThicknessMapUv:ut&&p(_.iridescenceThicknessMap.channel),sheenColorMapUv:pt&&p(_.sheenColorMap.channel),sheenRoughnessMapUv:$&&p(_.sheenRoughnessMap.channel),specularMapUv:K&&p(_.specularMap.channel),specularColorMapUv:dt&&p(_.specularColorMap.channel),specularIntensityMapUv:bt&&p(_.specularIntensityMap.channel),transmissionMapUv:U&&p(_.transmissionMap.channel),thicknessMapUv:J&&p(_.thicknessMap.channel),alphaMapUv:lt&&p(_.alphaMap.channel),vertexTangents:!!D.attributes.tangent&&(ae||he),vertexNormals:!!D.attributes.normal,vertexColors:_.vertexColors,vertexAlphas:_.vertexColors===!0&&!!D.attributes.color&&D.attributes.color.itemSize===4,pointsUvs:R.isPoints===!0&&!!D.attributes.uv&&(wt||lt),fog:!!C,useFog:_.fog===!0,fogExp2:!!C&&C.isFogExp2,flatShading:_.wireframe===!1&&(_.flatShading===!0||D.attributes.normal===void 0&&ae===!1&&(_.isMeshLambertMaterial||_.isMeshPhongMaterial||_.isMeshStandardMaterial||_.isMeshPhysicalMaterial)),sizeAttenuation:_.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:at,skinning:R.isSkinnedMesh===!0,hasPositionAttribute:D.attributes.position!==void 0,morphTargets:D.morphAttributes.position!==void 0,morphNormals:D.morphAttributes.normal!==void 0,morphColors:D.morphAttributes.color!==void 0,morphTargetsCount:et,morphTextureStride:ot,numSunLights:S.sun.length,numDirLights:S.directional.length,numPointLights:S.point.length,numSpotLights:S.spot.length,numSpotLightMaps:S.spotLightMap.length,numRectAreaLights:S.rectArea.length,numHemiLights:S.hemi.length,numSunLightShadows:S.sunShadowMap.length,numDirLightShadows:S.directionalShadowMap.length,numPointLightShadows:S.pointShadowMap.length,numSpotLightShadows:S.spotShadowMap.length,numSpotLightShadowsWithMaps:S.numSpotLightShadowsWithMaps,numLightProbeGrids:P.filter(vt=>vt.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:_.dithering,shadowMapEnabled:n.shadowMap.enabled&&I.length>0,shadowMapType:n.shadowMap.type,toneMapping:nt,decodeVideoTexture:wt&&_.map.isVideoTexture===!0&&Kt.getTransfer(_.map.colorSpace)===oe,decodeVideoTextureEmissive:de&&_.emissiveMap.isVideoTexture===!0&&Kt.getTransfer(_.emissiveMap.colorSpace)===oe,premultipliedAlpha:_.premultipliedAlpha,doubleSided:_.side===ze,flipSided:_.side===Be,useDepthPacking:_.depthPacking>=0,depthPacking:_.depthPacking||0,index0AttributeName:_.index0AttributeName,extensionClipCullDistance:Dt&&_.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Dt&&_.extensions.multiDraw===!0||Jt)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:_.customProgramCacheKey()};return Ct.vertexUv1s=l.has(1),Ct.vertexUv2s=l.has(2),Ct.vertexUv3s=l.has(3),l.clear(),Ct}function x(_){let S=[];if(_.shaderID?S.push(_.shaderID):(S.push(_.customVertexShaderID),S.push(_.customFragmentShaderID)),_.defines!==void 0)for(let I in _.defines)S.push(I),S.push(_.defines[I]);return _.isRawShaderMaterial===!1&&(m(S,_),f(S,_)),S.push(_.customProgramCacheKey),S.join()}function m(_,S){_.push(S.precision),_.push(S.outputColorSpace),_.push(S.envMapMode),_.push(S.envMapPMREM),_.push(S.envMapMaxLod),_.push(S.envMapSize),_.push(S.mapUv),_.push(S.alphaMapUv),_.push(S.lightMapUv),_.push(S.aoMapUv),_.push(S.bumpMapUv),_.push(S.normalMapUv),_.push(S.displacementMapUv),_.push(S.emissiveMapUv),_.push(S.metalnessMapUv),_.push(S.roughnessMapUv),_.push(S.anisotropyMapUv),_.push(S.clearcoatMapUv),_.push(S.clearcoatNormalMapUv),_.push(S.clearcoatRoughnessMapUv),_.push(S.diffuseRoughnessMapUv),_.push(S.iridescenceMapUv),_.push(S.iridescenceThicknessMapUv),_.push(S.sheenColorMapUv),_.push(S.sheenRoughnessMapUv),_.push(S.specularMapUv),_.push(S.specularColorMapUv),_.push(S.specularIntensityMapUv),_.push(S.transmissionMapUv),_.push(S.thicknessMapUv),_.push(S.combine),_.push(S.fogExp2),_.push(S.sizeAttenuation),_.push(S.morphTargetsCount),_.push(S.numSunLights),_.push(S.numDirLights),_.push(S.numPointLights),_.push(S.numSpotLights),_.push(S.numSpotLightMaps),_.push(S.numHemiLights),_.push(S.numRectAreaLights),_.push(S.numSunLightShadows),_.push(S.numDirLightShadows),_.push(S.numPointLightShadows),_.push(S.numSpotLightShadows),_.push(S.numSpotLightShadowsWithMaps),_.push(S.numLightProbeGrids),_.push(S.shadowMapType),_.push(S.toneMapping),_.push(S.numClippingPlanes),_.push(S.numClipIntersection),_.push(S.depthPacking)}function f(_,S){a.disableAll(),S.instancing&&a.enable(0),S.instancingColor&&a.enable(1),S.instancingMorph&&a.enable(2),S.matcap&&a.enable(3),S.envMap&&a.enable(4),S.normalMapObjectSpace&&a.enable(5),S.normalMapTangentSpace&&a.enable(6),S.clearcoat&&a.enable(7),S.iridescence&&a.enable(8),S.alphaTest&&a.enable(9),S.vertexColors&&a.enable(10),S.vertexAlphas&&a.enable(11),S.vertexUv1s&&a.enable(12),S.vertexUv2s&&a.enable(13),S.vertexUv3s&&a.enable(14),S.vertexTangents&&a.enable(15),S.anisotropy&&a.enable(16),S.alphaHash&&a.enable(17),S.batching&&a.enable(18),S.dispersion&&a.enable(19),S.retroreflection&&a.enable(24),S.diffuseRoughness&&a.enable(25),S.batchingColor&&a.enable(20),S.gradientMap&&a.enable(21),S.packedNormalMap&&a.enable(22),S.vertexNormals&&a.enable(23),_.push(a.mask),a.disableAll(),S.fog&&a.enable(0),S.useFog&&a.enable(1),S.flatShading&&a.enable(2),S.logarithmicDepthBuffer&&a.enable(3),S.reversedDepthBuffer&&a.enable(4),S.skinning&&a.enable(5),S.morphTargets&&a.enable(6),S.morphNormals&&a.enable(7),S.morphColors&&a.enable(8),S.premultipliedAlpha&&a.enable(9),S.shadowMapEnabled&&a.enable(10),S.doubleSided&&a.enable(11),S.flipSided&&a.enable(12),S.useDepthPacking&&a.enable(13),S.dithering&&a.enable(14),S.transmission&&a.enable(15),S.sheen&&a.enable(16),S.opaque&&a.enable(17),S.pointsUvs&&a.enable(18),S.decodeVideoTexture&&a.enable(19),S.decodeVideoTextureEmissive&&a.enable(20),S.alphaToCoverage&&a.enable(21),S.numLightProbeGrids>0&&a.enable(22),S.hasPositionAttribute&&a.enable(23),_.push(a.mask)}function v(_){let S=d[_.type],I;if(S){let w=Ni[S];I=yh.clone(w.uniforms)}else I=_.uniforms;return I}function b(_,S){let I=h.get(S);return I!==void 0?++I.usedTimes:(I=new I0(n,S,_,s),c.push(I),h.set(S,I)),I}function y(_){if(--_.usedTimes===0){let S=c.indexOf(_);c[S]=c[c.length-1],c.pop(),h.delete(_.cacheKey),_.destroy()}}function A(_){o.remove(_)}function M(){o.dispose()}return{getParameters:g,getProgramCacheKey:x,getUniforms:v,acquireProgram:b,releaseProgram:y,releaseShaderCache:A,programs:c,dispose:M}}function N0(){let n=new WeakMap;function t(a){return n.has(a)}function e(a){let o=n.get(a);return o===void 0&&(o={},n.set(a,o)),o}function i(a){n.delete(a)}function s(a,o,l){n.get(a)[o]=l}function r(){n=new WeakMap}return{has:t,get:e,remove:i,update:s,dispose:r}}function U0(n,t){return n.groupOrder!==t.groupOrder?n.groupOrder-t.groupOrder:n.renderOrder!==t.renderOrder?n.renderOrder-t.renderOrder:n.material.id!==t.material.id?n.material.id-t.material.id:n.materialVariant!==t.materialVariant?n.materialVariant-t.materialVariant:n.z!==t.z?n.z-t.z:n.id-t.id}function kh(n,t){return n.groupOrder!==t.groupOrder?n.groupOrder-t.groupOrder:n.renderOrder!==t.renderOrder?n.renderOrder-t.renderOrder:n.z!==t.z?t.z-n.z:n.id-t.id}function Gh(){let n=[],t=0,e=[],i=[],s=[];function r(){t=0,e.length=0,i.length=0,s.length=0}function a(d){let p=0;return d.isInstancedMesh&&(p+=2),d.isSkinnedMesh&&(p+=1),p}function o(d,p,g,x,m,f){let v=n[t];return v===void 0?(v={id:d.id,object:d,geometry:p,material:g,materialVariant:a(d),groupOrder:x,renderOrder:d.renderOrder,z:m,group:f},n[t]=v):(v.id=d.id,v.object=d,v.geometry=p,v.material=g,v.materialVariant=a(d),v.groupOrder=x,v.renderOrder=d.renderOrder,v.z=m,v.group=f),t++,v}function l(d,p,g,x,m,f,v){v.reversedDepth===!0&&(m=-m);let b=o(d,p,g,x,m,f);g.transmission>0?i.push(b):g.transparent===!0?s.push(b):e.push(b)}function c(d,p,g,x,m,f){let v=o(d,p,g,x,m,f);g.transmission>0?i.unshift(v):g.transparent===!0?s.unshift(v):e.unshift(v)}function h(d,p){e.length>1&&e.sort(d||U0),i.length>1&&i.sort(p||kh),s.length>1&&s.sort(p||kh)}function u(){for(let d=t,p=n.length;d<p;d++){let g=n[d];if(g.id===null)break;g.id=null,g.object=null,g.geometry=null,g.material=null,g.group=null}}return{opaque:e,transmissive:i,transparent:s,init:r,push:l,unshift:c,finish:u,sort:h}}function F0(){let n=new WeakMap;function t(i,s){let r=n.get(i),a;return r===void 0?(a=new Gh,n.set(i,[a])):s>=r.length?(a=new Gh,r.push(a)):a=r[s],a}function e(){n=new WeakMap}return{get:t,dispose:e}}function O0(){let n={};return{get:function(t){if(n[t.id]!==void 0)return n[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new O,color:new zt};break;case"SpotLight":e={position:new O,direction:new O,color:new zt,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new O,color:new zt,distance:0,decay:0};break;case"HemisphereLight":e={direction:new O,skyColor:new zt,groundColor:new zt};break;case"RectAreaLight":e={color:new zt,position:new O,halfWidth:new O,halfHeight:new O};break}return n[t.id]=e,e}}}function B0(){let n={};return{get:function(t){if(n[t.id]!==void 0)return n[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new kt};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new kt};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new kt,shadowCameraNear:1,shadowCameraFar:1e3};break}return n[t.id]=e,e}}}function k0(n,t){return(t.castShadow?2:0)-(n.castShadow?2:0)+(t.map?1:0)-(n.map?1:0)}function G0(n){let t=new O0,e=B0(),i={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},s=new O,r=new le,a=new le;function o(c){let h=0,u=0,d=0,p=0,g=0,x=0,m=0,f=0,v=0,b=0,y=0,A=0,M=0,_=0,S=0,I=0;c.sort(k0);for(let R=0,P=c.length;R<P;R++){let C=c[R],D=C.color,N=C.intensity,k=C.distance,z=null;if(C.shadow&&C.shadow.map&&(C.shadow.map.texture.format===cn?z=C.shadow.map.texture:z=C.shadow.map.depthTexture||C.shadow.map.texture),C.isAmbientLight)h+=D.r*N,u+=D.g*N,d+=D.b*N;else if(C.isSunLight){let X=t.get(C);if(X.color.copy(C.color).multiplyScalar(C.intensity),C.castShadow){let G=C.shadow,Y=e.get(C);Y.shadowIntensity=G.intensity,Y.shadowBias=G.bias,Y.shadowNormalBias=G.normalBias,Y.shadowRadius=G.radius,Y.shadowMapSize.copy(G.mapSize).multiply(G.getFrameExtents()),i.sunShadow[g]=Y,i.sunShadowMap[g]=z;let et=G.getViewportCount();for(let ot=0;ot<et;ot++)i.sunShadowMatrix[x+ot]=G.getMatrix(ot),i.sunShadowCascade[x+ot]=G._cascadeData[ot];x+=et,g++}i.sun[p]=X,p++}else if(C.isDirectionalLight){let X=t.get(C);if(X.color.copy(C.color).multiplyScalar(C.intensity),C.castShadow){let G=C.shadow,Y=e.get(C);Y.shadowIntensity=G.intensity,Y.shadowBias=G.bias,Y.shadowNormalBias=G.normalBias,Y.shadowRadius=G.radius,Y.shadowMapSize=G.mapSize,i.directionalShadow[m]=Y,i.directionalShadowMap[m]=z,i.directionalShadowMatrix[m]=C.shadow.matrix,A++}i.directional[m]=X,m++}else if(C.isSpotLight){let X=t.get(C);X.position.setFromMatrixPosition(C.matrixWorld),X.color.copy(D).multiplyScalar(N),X.distance=k,X.coneCos=Math.cos(C.angle),X.penumbraCos=Math.cos(C.angle*(1-C.penumbra)),X.decay=C.decay,i.spot[v]=X;let G=C.shadow;if(C.map&&(i.spotLightMap[S]=C.map,S++,G.updateMatrices(C),C.castShadow&&I++),i.spotLightMatrix[v]=G.matrix,C.castShadow){let Y=e.get(C);Y.shadowIntensity=G.intensity,Y.shadowBias=G.bias,Y.shadowNormalBias=G.normalBias,Y.shadowRadius=G.radius,Y.shadowMapSize=G.mapSize,i.spotShadow[v]=Y,i.spotShadowMap[v]=z,_++}v++}else if(C.isRectAreaLight){let X=t.get(C);X.color.copy(D).multiplyScalar(N),X.halfWidth.set(C.width*.5,0,0),X.halfHeight.set(0,C.height*.5,0),i.rectArea[b]=X,b++}else if(C.isPointLight){let X=t.get(C);if(X.color.copy(C.color).multiplyScalar(C.intensity),X.distance=C.distance,X.decay=C.decay,C.castShadow){let G=C.shadow,Y=e.get(C);Y.shadowIntensity=G.intensity,Y.shadowBias=G.bias,Y.shadowNormalBias=G.normalBias,Y.shadowRadius=G.radius,Y.shadowMapSize=G.mapSize,Y.shadowCameraNear=G.camera.near,Y.shadowCameraFar=G.camera.far,i.pointShadow[f]=Y,i.pointShadowMap[f]=z,i.pointShadowMatrix[f]=C.shadow.matrix,M++}i.point[f]=X,f++}else if(C.isHemisphereLight){let X=t.get(C);X.skyColor.copy(C.color).multiplyScalar(N),X.groundColor.copy(C.groundColor).multiplyScalar(N),i.hemi[y]=X,y++}}b>0&&(n.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=yt.LTC_FLOAT_1,i.rectAreaLTC2=yt.LTC_FLOAT_2):(i.rectAreaLTC1=yt.LTC_HALF_1,i.rectAreaLTC2=yt.LTC_HALF_2)),i.ambient[0]=h,i.ambient[1]=u,i.ambient[2]=d;let w=i.hash;(w.sunLength!==p||w.directionalLength!==m||w.pointLength!==f||w.spotLength!==v||w.rectAreaLength!==b||w.hemiLength!==y||w.numSunShadows!==g||w.numDirectionalShadows!==A||w.numPointShadows!==M||w.numSpotShadows!==_||w.numSpotMaps!==S)&&(i.sun.length=p,i.directional.length=m,i.spot.length=v,i.rectArea.length=b,i.point.length=f,i.hemi.length=y,i.sunShadow.length=g,i.sunShadowMap.length=g,i.sunShadowMatrix.length=x,i.sunShadowCascade.length=x,i.directionalShadow.length=A,i.directionalShadowMap.length=A,i.directionalShadowMatrix.length=A,i.pointShadow.length=M,i.pointShadowMap.length=M,i.pointShadowMatrix.length=M,i.spotShadow.length=_,i.spotShadowMap.length=_,i.spotLightMatrix.length=_+S-I,i.spotLightMap.length=S,i.numSpotLightShadowsWithMaps=I,w.sunLength=p,w.directionalLength=m,w.pointLength=f,w.spotLength=v,w.rectAreaLength=b,w.hemiLength=y,w.numSunShadows=g,w.numDirectionalShadows=A,w.numPointShadows=M,w.numSpotShadows=_,w.numSpotMaps=S,i.version=z0++)}function l(c,h){let u=0,d=0,p=0,g=0,x=0,m=0,f=h.matrixWorldInverse;for(let v=0,b=c.length;v<b;v++){let y=c[v];if(y.isSunLight){let A=i.sun[u];A.direction.setFromMatrixPosition(y.matrixWorld),A.direction.transformDirection(f),u++}else if(y.isDirectionalLight){let A=i.directional[d];A.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),A.direction.sub(s),A.direction.transformDirection(f),d++}else if(y.isSpotLight){let A=i.spot[g];A.position.setFromMatrixPosition(y.matrixWorld),A.position.applyMatrix4(f),A.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),A.direction.sub(s),A.direction.transformDirection(f),g++}else if(y.isRectAreaLight){let A=i.rectArea[x];A.position.setFromMatrixPosition(y.matrixWorld),A.position.applyMatrix4(f),a.identity(),r.copy(y.matrixWorld),r.premultiply(f),a.extractRotation(r),A.halfWidth.set(y.width*.5,0,0),A.halfHeight.set(0,y.height*.5,0),A.halfWidth.applyMatrix4(a),A.halfHeight.applyMatrix4(a),x++}else if(y.isPointLight){let A=i.point[p];A.position.setFromMatrixPosition(y.matrixWorld),A.position.applyMatrix4(f),p++}else if(y.isHemisphereLight){let A=i.hemi[m];A.direction.setFromMatrixPosition(y.matrixWorld),A.direction.transformDirection(f),m++}}}return{setup:o,setupView:l,state:i}}function Hh(n){let t=new G0(n),e=[],i=[],s=[];function r(u){h.camera=u,e.length=0,i.length=0,s.length=0}function a(u){u.isLightProbeGrid?s.push(u):e.push(u)}function o(u){i.push(u)}function l(){t.setup(e),s.sort((u,d)=>u.priority-d.priority||u.id-d.id)}function c(u){t.setupView(e,u)}let h={lightsArray:e,shadowsArray:i,lightProbeGridArray:s,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function H0(n){let t=new WeakMap;function e(s,r=0){let a=t.get(s),o;return a===void 0?(o=new Hh(n),t.set(s,[o])):r>=a.length?(o=new Hh(n),a.push(o)):o=a[r],o}function i(){t=new WeakMap}return{get:e,dispose:i}}function q0(n,t,e){let i=new en,s=new kt,r=new kt,a=new pe,o=new Jr,l=new $r,c={},h=e.maxTextureSize,u={[on]:Be,[Be]:on,[ze]:ze},d=new hi({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new kt},radius:{value:4}},vertexShader:V0,fragmentShader:W0}),p=d.clone();p.defines.HORIZONTAL_PASS=1;let g=new Fe;g.setAttribute("position",new ni(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let x=new Gt(g,d),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Os;let f=this.type;this.render=function(M,_,S){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||M.length===0)return;this.type===ha&&(Ot("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=Os);let I=n.getRenderTarget(),w=n.getActiveCubeFace(),R=n.getActiveMipmapLevel(),P=n.state;P.setBlending(bn),P.buffers.depth.getReversed()===!0?P.buffers.color.setClear(0,0,0,0):P.buffers.color.setClear(1,1,1,1),P.buffers.depth.setTest(!0),P.setScissorTest(!1);let C=f!==this.type;C&&_.traverse(function(D){D.material&&(Array.isArray(D.material)?D.material.forEach(N=>N.needsUpdate=!0):D.material.needsUpdate=!0)});for(let D=0,N=M.length;D<N;D++){let k=M[D],z=k.shadow;if(z===void 0){Ot("WebGLShadowMap:",k,"has no shadow.");continue}if(z.autoUpdate===!1&&z.needsUpdate===!1)continue;s.copy(z.mapSize);let X=z.getFrameExtents();s.multiply(X),r.copy(z.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/X.x),s.x=r.x*X.x,z.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/X.y),s.y=r.y*X.y,z.mapSize.y=r.y));let G=n.state.buffers.depth.getReversed();if(z.camera._reversedDepth=G,z.map===null||C===!0){if(z.map!==null&&(z.map.depthTexture!==null&&(z.map.depthTexture.dispose(),z.map.depthTexture=null),z.map.dispose()),this.type===ts){if(k.isPointLight){Ot("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}z.map=new si(s.x,s.y,{format:cn,type:yi,minFilter:Ke,magFilter:Ke,generateMipmaps:!1}),z.map.texture.name=k.name+".shadowMap",z.map.depthTexture=new Vi(s.x,s.y,ai),z.map.depthTexture.name=k.name+".shadowMapDepth",z.map.depthTexture.format=wi,z.map.depthTexture.compareFunction=null,z.map.depthTexture.minFilter=ye,z.map.depthTexture.magFilter=ye}else k.isPointLight?(z.map=new $s(s.x),z.map.depthTexture=new ws(s.x,vi)):(z.map=new si(s.x,s.y),z.map.depthTexture=new Vi(s.x,s.y,vi)),z.map.depthTexture.name=k.name+".shadowMap",z.map.depthTexture.format=wi,this.type===Os?(z.map.depthTexture.compareFunction=G?yl:vl,z.map.depthTexture.minFilter=Ke,z.map.depthTexture.magFilter=Ke):(z.map.depthTexture.compareFunction=null,z.map.depthTexture.minFilter=ye,z.map.depthTexture.magFilter=ye);z.camera.updateProjectionMatrix()}z.map.isWebGLCubeRenderTarget!==!0&&(z.map.width!==s.x||z.map.height!==s.y)&&z.map.setSize(s.x,s.y);let Y=z.map.isWebGLCubeRenderTarget?6:z.getViewportCount();k.isPointLight!==!0&&z.updateMatrices(k,S);let et=(z.camera.layers.mask&4294967294)!==0?z.camera.layers:S.layers;for(let ot=0;ot<Y;ot++){let It=z.getCamera(ot);if(k.isPointLight){let Z=z.camera,st=z.matrix,ht=k.distance||Z.far;ht!==Z.far&&(Z.far=ht,Z.updateProjectionMatrix()),Zs.setFromMatrixPosition(k.matrixWorld),Z.position.copy(Zs),Fl.copy(Z.position),Fl.add(X0[ot]),Z.up.copy(Y0[ot]),Z.lookAt(Fl),Z.updateMatrixWorld(),st.makeTranslation(-Zs.x,-Zs.y,-Zs.z),Vh.multiplyMatrices(Z.projectionMatrix,Z.matrixWorldInverse),z._frustum.setFromProjectionMatrix(Vh,Z.coordinateSystem,Z.reversedDepth)}if(z.map.isWebGLCubeRenderTarget)n.setRenderTarget(z.map,ot),n.clear();else{ot===0&&(n.setRenderTarget(z.map),n.clear());let Z=z.getViewport(ot);a.set(r.x*Z.x,r.y*Z.y,r.x*Z.z,r.y*Z.w),P.viewport(a)}i=z.getFrustum(ot),y(_,S,It,k,et,this.type)}z.isPointLightShadow!==!0&&this.type===ts&&v(z,S),z.needsUpdate=!1}f=this.type,m.needsUpdate=!1,n.setRenderTarget(I,w,R)};function v(M,_){let S=t.update(x);d.defines.VSM_SAMPLES!==M.blurSamples&&(d.defines.VSM_SAMPLES=M.blurSamples,p.defines.VSM_SAMPLES=M.blurSamples,d.needsUpdate=!0,p.needsUpdate=!0),M.mapPass===null?M.mapPass=new si(s.x,s.y,{format:cn,type:yi}):(M.mapPass.width!==M.map.width||M.mapPass.height!==M.map.height)&&M.mapPass.setSize(M.map.width,M.map.height),d.uniforms.shadow_pass.value=M.map.depthTexture,d.uniforms.resolution.value.set(M.map.width,M.map.height),d.uniforms.radius.value=M.radius,n.setRenderTarget(M.mapPass),n.clear(),n.renderBufferDirect(_,null,S,d,x,null),p.uniforms.shadow_pass.value=M.mapPass.texture,p.uniforms.resolution.value.set(M.map.width,M.map.height),p.uniforms.radius.value=M.radius,n.setRenderTarget(M.map),n.clear(),n.renderBufferDirect(_,null,S,p,x,null)}function b(M,_,S,I){let w=null,R=S.isPointLight===!0?M.customDistanceMaterial:M.customDepthMaterial;if(R!==void 0)w=R;else if(w=S.isPointLight===!0?l:o,n.localClippingEnabled&&_.clipShadows===!0&&Array.isArray(_.clippingPlanes)&&_.clippingPlanes.length!==0||_.displacementMap&&_.displacementScale!==0||_.alphaMap&&_.alphaTest>0||_.map&&_.alphaTest>0||_.alphaToCoverage===!0){let P=w.uuid,C=_.uuid,D=c[P];D===void 0&&(D={},c[P]=D);let N=D[C];N===void 0&&(N=w.clone(),D[C]=N,_.addEventListener("dispose",A)),w=N}if(w.visible=_.visible,w.wireframe=_.wireframe,I===ts?w.side=_.shadowSide!==null?_.shadowSide:_.side:w.side=_.shadowSide!==null?_.shadowSide:u[_.side],w.alphaMap=_.alphaMap,w.alphaTest=_.alphaToCoverage===!0?.5:_.alphaTest,w.map=_.map,w.clipShadows=_.clipShadows,w.clippingPlanes=_.clippingPlanes,w.clipIntersection=_.clipIntersection,w.displacementMap=_.displacementMap,w.displacementScale=_.displacementScale,w.displacementBias=_.displacementBias,w.wireframeLinewidth=_.wireframeLinewidth,w.linewidth=_.linewidth,S.isPointLight===!0&&w.isMeshDistanceMaterial===!0){let P=n.properties.get(w);P.light=S}return w}function y(M,_,S,I,w,R){if(M.visible===!1)return;if(M.layers.test(w)&&(M.isMesh||M.isLine||M.isPoints)&&(M.castShadow||M.receiveShadow&&R===ts)&&(!M.frustumCulled||M.intersectsFrustum(i))){M.modelViewMatrix.multiplyMatrices(S.matrixWorldInverse,M.matrixWorld);let D=t.update(M),N=M.material;if(Array.isArray(N)){let k=D.groups;for(let z=0,X=k.length;z<X;z++){let G=k[z],Y=N[G.materialIndex];if(Y&&Y.visible){let et=b(M,Y,I,R);M.onBeforeShadow(n,M,_,S,D,et,G),n.renderBufferDirect(S,null,D,et,M,G),M.onAfterShadow(n,M,_,S,D,et,G)}}}else if(N.visible){let k=b(M,N,I,R);M.onBeforeShadow(n,M,_,S,D,k,null),n.renderBufferDirect(S,null,D,k,M,null),M.onAfterShadow(n,M,_,S,D,k,null)}}let C=M.children;for(let D=0,N=C.length;D<N;D++)y(C[D],_,S,I,w,R)}function A(M){M.target.removeEventListener("dispose",A);for(let S in c){let I=c[S],w=M.target.uuid;w in I&&(I[w].dispose(),delete I[w])}}}function Z0(n,t){function e(){let U=!1,J=new pe,it=null,lt=new pe(0,0,0,0);return{setMask:function(_t){it!==_t&&!U&&(n.colorMask(_t,_t,_t,_t),it=_t)},setLocked:function(_t){U=_t},setClear:function(_t,xt,Dt,nt,Vt){Vt===!0&&(_t*=nt,xt*=nt,Dt*=nt),J.set(_t,xt,Dt,nt),lt.equals(J)===!1&&(n.clearColor(_t,xt,Dt,nt),lt.copy(J))},reset:function(){U=!1,it=null,lt.set(-1,0,0,0)}}}function i(){let U=!1,J=!1,it=null,lt=null,_t=null;return{setReversed:function(xt){if(J!==xt){let Dt=t.get("EXT_clip_control");xt?Dt.clipControlEXT(Dt.LOWER_LEFT_EXT,Dt.ZERO_TO_ONE_EXT):Dt.clipControlEXT(Dt.LOWER_LEFT_EXT,Dt.NEGATIVE_ONE_TO_ONE_EXT),J=xt;let nt=_t;_t=null,this.setClear(nt)}},getReversed:function(){return J},setTest:function(xt){xt?at(n.DEPTH_TEST):St(n.DEPTH_TEST)},setMask:function(xt){it!==xt&&!U&&(n.depthMask(xt),it=xt)},setFunc:function(xt){if(J&&(xt=xh[xt]),lt!==xt){switch(xt){case Pr:n.depthFunc(n.NEVER);break;case Dr:n.depthFunc(n.ALWAYS);break;case Nr:n.depthFunc(n.LESS);break;case Xn:n.depthFunc(n.LEQUAL);break;case Ur:n.depthFunc(n.EQUAL);break;case Fr:n.depthFunc(n.GEQUAL);break;case Or:n.depthFunc(n.GREATER);break;case Br:n.depthFunc(n.NOTEQUAL);break;default:n.depthFunc(n.LEQUAL)}lt=xt}},setLocked:function(xt){U=xt},setClear:function(xt){_t!==xt&&(_t=xt,J&&(xt=1-xt),n.clearDepth(xt))},reset:function(){U=!1,it=null,lt=null,_t=null,J=!1}}}function s(){let U=!1,J=null,it=null,lt=null,_t=null,xt=null,Dt=null,nt=null,Vt=null;return{setTest:function(Ct){U||(Ct?at(n.STENCIL_TEST):St(n.STENCIL_TEST))},setMask:function(Ct){J!==Ct&&!U&&(n.stencilMask(Ct),J=Ct)},setFunc:function(Ct,vt,Xt){(it!==Ct||lt!==vt||_t!==Xt)&&(n.stencilFunc(Ct,vt,Xt),it=Ct,lt=vt,_t=Xt)},setOp:function(Ct,vt,Xt){(xt!==Ct||Dt!==vt||nt!==Xt)&&(n.stencilOp(Ct,vt,Xt),xt=Ct,Dt=vt,nt=Xt)},setLocked:function(Ct){U=Ct},setClear:function(Ct){Vt!==Ct&&(n.clearStencil(Ct),Vt=Ct)},reset:function(){U=!1,J=null,it=null,lt=null,_t=null,xt=null,Dt=null,nt=null,Vt=null}}}let r=new e,a=new i,o=new s,l={},c=new WeakMap,h={},u={},d={},p=new WeakMap,g=[],x=null,m=!1,f=null,v=null,b=null,y=null,A=null,M=null,_=null,S=new zt(0,0,0),I=0,w=!1,R=null,P=null,C=null,D=null,N=null,k=n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS),z=!1,X=0,G=n.getParameter(n.VERSION);G.indexOf("WebGL")!==-1?(X=parseFloat(/^WebGL (\d)/.exec(G)[1]),z=X>=1):G.indexOf("OpenGL ES")!==-1&&(X=parseFloat(/^OpenGL ES (\d)/.exec(G)[1]),z=X>=2);let Y=null,et={},ot=n.getParameter(n.SCISSOR_BOX),It=n.getParameter(n.VIEWPORT),Z=new pe().fromArray(ot),st=new pe().fromArray(It);function ht(U,J,it,lt){let _t=new Uint8Array(4),xt=n.createTexture();n.bindTexture(U,xt),n.texParameteri(U,n.TEXTURE_MIN_FILTER,n.NEAREST),n.texParameteri(U,n.TEXTURE_MAG_FILTER,n.NEAREST);for(let Dt=0;Dt<it;Dt++)U===n.TEXTURE_3D||U===n.TEXTURE_2D_ARRAY?n.texImage3D(J,0,n.RGBA,1,1,lt,0,n.RGBA,n.UNSIGNED_BYTE,_t):n.texImage2D(J+Dt,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,_t);return xt}let ft={};ft[n.TEXTURE_2D]=ht(n.TEXTURE_2D,n.TEXTURE_2D,1),ft[n.TEXTURE_CUBE_MAP]=ht(n.TEXTURE_CUBE_MAP,n.TEXTURE_CUBE_MAP_POSITIVE_X,6),ft[n.TEXTURE_2D_ARRAY]=ht(n.TEXTURE_2D_ARRAY,n.TEXTURE_2D_ARRAY,1,1),ft[n.TEXTURE_3D]=ht(n.TEXTURE_3D,n.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),at(n.DEPTH_TEST),a.setFunc(Xn),ae(!1),Pe(Qo),at(n.CULL_FACE),ce(bn);function at(U){h[U]!==!0&&(n.enable(U),h[U]=!0)}function St(U){h[U]!==!1&&(n.disable(U),h[U]=!1)}function Jt(U,J){return U===n.FRAMEBUFFER?d[n.DRAW_FRAMEBUFFER]===J&&d[n.READ_FRAMEBUFFER]===J?!1:(n.bindFramebuffer(n.FRAMEBUFFER,J),d[n.DRAW_FRAMEBUFFER]=J,d[n.READ_FRAMEBUFFER]=J,!0):d[U]===J?!1:(n.bindFramebuffer(U,J),d[U]=J,!0)}function wt(U){return U===n.FRAMEBUFFER&&(U=n.DRAW_FRAMEBUFFER),d[U]||null}function jt(U,J){let it=g,lt=!1;if(U){it=p.get(J),it===void 0&&(it=[],p.set(J,it));let _t=U.textures;if(it.length!==_t.length||it[0]!==n.COLOR_ATTACHMENT0){for(let xt=0,Dt=_t.length;xt<Dt;xt++)it[xt]=n.COLOR_ATTACHMENT0+xt;it.length=_t.length,lt=!0}}else it[0]!==n.BACK&&(it[0]=n.BACK,lt=!0);lt&&n.drawBuffers(it)}function re(U){return x!==U?(n.useProgram(U),x=U,!0):!1}let Ht={[En]:n.FUNC_ADD,[kc]:n.FUNC_SUBTRACT,[Gc]:n.FUNC_REVERSE_SUBTRACT};Ht[Hc]=n.MIN,Ht[Vc]=n.MAX;let be={[Wc]:n.ZERO,[Xc]:n.ONE,[Yc]:n.SRC_COLOR,[il]:n.SRC_ALPHA,[Qc]:n.SRC_ALPHA_SATURATE,[$c]:n.DST_COLOR,[Zc]:n.DST_ALPHA,[qc]:n.ONE_MINUS_SRC_COLOR,[nl]:n.ONE_MINUS_SRC_ALPHA,[Kc]:n.ONE_MINUS_DST_COLOR,[Jc]:n.ONE_MINUS_DST_ALPHA,[jc]:n.CONSTANT_COLOR,[th]:n.ONE_MINUS_CONSTANT_COLOR,[eh]:n.CONSTANT_ALPHA,[ih]:n.ONE_MINUS_CONSTANT_ALPHA};function ce(U,J,it,lt,_t,xt,Dt,nt,Vt,Ct){if(U===bn){m===!0&&(St(n.BLEND),m=!1);return}if(m===!1&&(at(n.BLEND),m=!0),U!==zc){if(U!==f||Ct!==w){if((v!==En||A!==En)&&(n.blendEquation(n.FUNC_ADD),v=En,A=En),Ct)switch(U){case es:n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case jo:n.blendFunc(n.ONE,n.ONE);break;case tl:n.blendFuncSeparate(n.ZERO,n.ONE_MINUS_SRC_COLOR,n.ZERO,n.ONE);break;case el:n.blendFuncSeparate(n.DST_COLOR,n.ONE_MINUS_SRC_ALPHA,n.ZERO,n.ONE);break;default:Nt("WebGLState: Invalid blending: ",U);break}else switch(U){case es:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case jo:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE,n.ONE,n.ONE);break;case tl:Nt("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case el:Nt("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Nt("WebGLState: Invalid blending: ",U);break}b=null,y=null,M=null,_=null,S.set(0,0,0),I=0,f=U,w=Ct}return}_t=_t||J,xt=xt||it,Dt=Dt||lt,(J!==v||_t!==A)&&(n.blendEquationSeparate(Ht[J],Ht[_t]),v=J,A=_t),(it!==b||lt!==y||xt!==M||Dt!==_)&&(n.blendFuncSeparate(be[it],be[lt],be[xt],be[Dt]),b=it,y=lt,M=xt,_=Dt),(nt.equals(S)===!1||Vt!==I)&&(n.blendColor(nt.r,nt.g,nt.b,Vt),S.copy(nt),I=Vt),f=U,w=!1}function Ne(U,J){U.side===ze?St(n.CULL_FACE):at(n.CULL_FACE);let it=U.side===Be;J&&(it=!it),ae(it),U.blending===es&&U.transparent===!1?ce(bn):ce(U.blending,U.blendEquation,U.blendSrc,U.blendDst,U.blendEquationAlpha,U.blendSrcAlpha,U.blendDstAlpha,U.blendColor,U.blendAlpha,U.premultipliedAlpha),a.setFunc(U.depthFunc),a.setTest(U.depthTest),a.setMask(U.depthWrite),r.setMask(U.colorWrite);let lt=U.stencilWrite;o.setTest(lt),lt&&(o.setMask(U.stencilWriteMask),o.setFunc(U.stencilFunc,U.stencilRef,U.stencilFuncMask),o.setOp(U.stencilFail,U.stencilZFail,U.stencilZPass)),Rt(U.polygonOffset,U.polygonOffsetFactor,U.polygonOffsetUnits),U.alphaToCoverage===!0?at(n.SAMPLE_ALPHA_TO_COVERAGE):St(n.SAMPLE_ALPHA_TO_COVERAGE)}function ae(U){R!==U&&(U?n.frontFace(n.CW):n.frontFace(n.CCW),R=U)}function Pe(U){U!==Oc?(at(n.CULL_FACE),U!==P&&(U===Qo?n.cullFace(n.BACK):U===Bc?n.cullFace(n.FRONT):n.cullFace(n.FRONT_AND_BACK))):St(n.CULL_FACE),P=U}function de(U){U!==C&&(z&&n.lineWidth(U),C=U)}function Rt(U,J,it){U?(at(n.POLYGON_OFFSET_FILL),(D!==J||N!==it)&&(D=J,N=it,a.getReversed()&&(J=-J,it=-it),n.polygonOffset(J,it))):St(n.POLYGON_OFFSET_FILL)}function Wt(U){U?at(n.SCISSOR_TEST):St(n.SCISSOR_TEST)}function he(U){U===void 0&&(U=n.TEXTURE0+k-1),Y!==U&&(n.activeTexture(U),Y=U)}function B(U,J,it){it===void 0&&(Y===null?it=n.TEXTURE0+k-1:it=Y);let lt=et[it];lt===void 0&&(lt={type:void 0,texture:void 0},et[it]=lt),(lt.type!==U||lt.texture!==J)&&(Y!==it&&(n.activeTexture(it),Y=it),n.bindTexture(U,J||ft[U]),lt.type=U,lt.texture=J)}function Me(){let U=et[Y];U!==void 0&&U.type!==void 0&&(n.bindTexture(U.type,null),U.type=void 0,U.texture=void 0)}function ee(){try{n.compressedTexImage2D(...arguments)}catch(U){Nt("WebGLState:",U)}}function qt(){try{n.compressedTexImage3D(...arguments)}catch(U){Nt("WebGLState:",U)}}function ct(){try{n.texSubImage2D(...arguments)}catch(U){Nt("WebGLState:",U)}}function xe(){try{n.texSubImage3D(...arguments)}catch(U){Nt("WebGLState:",U)}}function Pt(){try{n.compressedTexSubImage2D(...arguments)}catch(U){Nt("WebGLState:",U)}}function Ut(){try{n.compressedTexSubImage3D(...arguments)}catch(U){Nt("WebGLState:",U)}}function L(){try{n.texStorage2D(...arguments)}catch(U){Nt("WebGLState:",U)}}function E(){try{n.texStorage3D(...arguments)}catch(U){Nt("WebGLState:",U)}}function H(){try{n.texImage2D(...arguments)}catch(U){Nt("WebGLState:",U)}}function tt(){try{n.texImage3D(...arguments)}catch(U){Nt("WebGLState:",U)}}function Q(U){return u[U]!==void 0?u[U]:n.getParameter(U)}function ut(U,J){u[U]!==J&&(n.pixelStorei(U,J),u[U]=J)}function pt(U){Z.equals(U)===!1&&(n.scissor(U.x,U.y,U.z,U.w),Z.copy(U))}function $(U){st.equals(U)===!1&&(n.viewport(U.x,U.y,U.z,U.w),st.copy(U))}function K(U,J){let it=c.get(J);it===void 0&&(it=new WeakMap,c.set(J,it));let lt=it.get(U);lt===void 0&&(lt=n.getUniformBlockIndex(J,U.name),n.uniformBlockBinding(J,lt,lt),it.set(U,lt))}function dt(U,J,it){let _t=c.get(J).get(U);l[_t]!==it&&(n.bindBufferBase(n.UNIFORM_BUFFER,_t,it),l[_t]=it)}function bt(){n.disable(n.BLEND),n.disable(n.CULL_FACE),n.disable(n.DEPTH_TEST),n.disable(n.POLYGON_OFFSET_FILL),n.disable(n.SCISSOR_TEST),n.disable(n.STENCIL_TEST),n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),n.blendEquation(n.FUNC_ADD),n.blendFunc(n.ONE,n.ZERO),n.blendFuncSeparate(n.ONE,n.ZERO,n.ONE,n.ZERO),n.blendColor(0,0,0,0),n.colorMask(!0,!0,!0,!0),n.clearColor(0,0,0,0),n.depthMask(!0),n.depthFunc(n.LESS),a.setReversed(!1),n.clearDepth(1),n.stencilMask(4294967295),n.stencilFunc(n.ALWAYS,0,4294967295),n.stencilOp(n.KEEP,n.KEEP,n.KEEP),n.clearStencil(0),n.cullFace(n.BACK),n.frontFace(n.CCW),n.polygonOffset(0,0),n.activeTexture(n.TEXTURE0),n.bindFramebuffer(n.FRAMEBUFFER,null),n.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),n.bindFramebuffer(n.READ_FRAMEBUFFER,null),n.useProgram(null),n.lineWidth(1),n.scissor(0,0,n.canvas.width,n.canvas.height),n.viewport(0,0,n.canvas.width,n.canvas.height),n.pixelStorei(n.PACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,!1),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,n.BROWSER_DEFAULT_WEBGL),n.pixelStorei(n.PACK_ROW_LENGTH,0),n.pixelStorei(n.PACK_SKIP_PIXELS,0),n.pixelStorei(n.PACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_ROW_LENGTH,0),n.pixelStorei(n.UNPACK_IMAGE_HEIGHT,0),n.pixelStorei(n.UNPACK_SKIP_PIXELS,0),n.pixelStorei(n.UNPACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_SKIP_IMAGES,0),h={},u={},Y=null,et={},d={},l={},p=new WeakMap,g=[],x=null,m=!1,f=null,v=null,b=null,y=null,A=null,M=null,_=null,S=new zt(0,0,0),I=0,w=!1,R=null,P=null,C=null,D=null,N=null,Z.set(0,0,n.canvas.width,n.canvas.height),st.set(0,0,n.canvas.width,n.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:at,disable:St,bindFramebuffer:Jt,getBoundFramebuffer:wt,drawBuffers:jt,useProgram:re,setBlending:ce,setMaterial:Ne,setFlipSided:ae,setCullFace:Pe,setLineWidth:de,setPolygonOffset:Rt,setScissorTest:Wt,activeTexture:he,bindTexture:B,unbindTexture:Me,compressedTexImage2D:ee,compressedTexImage3D:qt,texImage2D:H,texImage3D:tt,pixelStorei:ut,getParameter:Q,updateUBOMapping:K,uniformBlockBinding:dt,texStorage2D:L,texStorage3D:E,texSubImage2D:ct,texSubImage3D:xe,compressedTexSubImage2D:Pt,compressedTexSubImage3D:Ut,scissor:pt,viewport:$,reset:bt}}function J0(n,t,e,i,s,r,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new kt,h=new WeakMap,u=new Set,d,p=new WeakMap,g=new Set,x=new FinalizationRegistry(L=>g.delete(L)),m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function f(L,E){return m?new OffscreenCanvas(L,E):_s("canvas")}function v(L,E,H){let tt=1,Q=Ut(L);if((Q.width>H||Q.height>H)&&(tt=H/Math.max(Q.width,Q.height)),tt<1)if(typeof HTMLImageElement<"u"&&L instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&L instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&L instanceof ImageBitmap||typeof VideoFrame<"u"&&L instanceof VideoFrame){let ut=Math.floor(tt*Q.width),pt=Math.floor(tt*Q.height);d===void 0&&(d=f(ut,pt));let $=E?f(ut,pt):d;return $.width=ut,$.height=pt,$.getContext("2d").drawImage(L,0,0,ut,pt),Ot("WebGLRenderer: Texture has been resized from ("+Q.width+"x"+Q.height+") to ("+ut+"x"+pt+")."),$}else return"data"in L&&Ot("WebGLRenderer: Image in DataTexture is too big ("+Q.width+"x"+Q.height+")."),L;return L}function b(L){return L.type===ai&&(t.has("OES_texture_float_linear")===!1||t.has("EXT_color_buffer_float")===!1)?!1:L.generateMipmaps}function y(L){n.generateMipmap(L)}function A(L){return L.isWebGLCubeRenderTarget?n.TEXTURE_CUBE_MAP:L.isWebGL3DRenderTarget?n.TEXTURE_3D:L.isWebGLArrayRenderTarget||L.isCompressedArrayTexture?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D}function M(L,E,H,tt,Q,ut=!1){if(L!==null){if(n[L]!==void 0)return n[L];Ot("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+L+"'")}let pt;tt&&(pt=t.get("EXT_texture_norm16"),pt||Ot("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let $=E;if(E===n.RED&&(H===n.FLOAT&&($=n.R32F),H===n.HALF_FLOAT&&($=n.R16F),H===n.UNSIGNED_BYTE&&($=n.R8),H===n.UNSIGNED_SHORT&&pt&&($=pt.R16_EXT),H===n.SHORT&&pt&&($=pt.R16_SNORM_EXT)),E===n.RED_INTEGER&&(H===n.UNSIGNED_BYTE&&($=n.R8UI),H===n.UNSIGNED_SHORT&&($=n.R16UI),H===n.UNSIGNED_INT&&($=n.R32UI),H===n.BYTE&&($=n.R8I),H===n.SHORT&&($=n.R16I),H===n.INT&&($=n.R32I)),E===n.RG&&(H===n.FLOAT&&($=n.RG32F),H===n.HALF_FLOAT&&($=n.RG16F),H===n.UNSIGNED_BYTE&&($=n.RG8),H===n.UNSIGNED_SHORT&&pt&&($=pt.RG16_EXT),H===n.SHORT&&pt&&($=pt.RG16_SNORM_EXT)),E===n.RG_INTEGER&&(H===n.UNSIGNED_BYTE&&($=n.RG8UI),H===n.UNSIGNED_SHORT&&($=n.RG16UI),H===n.UNSIGNED_INT&&($=n.RG32UI),H===n.BYTE&&($=n.RG8I),H===n.SHORT&&($=n.RG16I),H===n.INT&&($=n.RG32I)),E===n.RGB_INTEGER&&(H===n.UNSIGNED_BYTE&&($=n.RGB8UI),H===n.UNSIGNED_SHORT&&($=n.RGB16UI),H===n.UNSIGNED_INT&&($=n.RGB32UI),H===n.BYTE&&($=n.RGB8I),H===n.SHORT&&($=n.RGB16I),H===n.INT&&($=n.RGB32I)),E===n.RGBA_INTEGER&&(H===n.UNSIGNED_BYTE&&($=n.RGBA8UI),H===n.UNSIGNED_SHORT&&($=n.RGBA16UI),H===n.UNSIGNED_INT&&($=n.RGBA32UI),H===n.BYTE&&($=n.RGBA8I),H===n.SHORT&&($=n.RGBA16I),H===n.INT&&($=n.RGBA32I)),E===n.RGB&&(H===n.UNSIGNED_SHORT&&pt&&($=pt.RGB16_EXT),H===n.SHORT&&pt&&($=pt.RGB16_SNORM_EXT),H===n.UNSIGNED_INT_5_9_9_9_REV&&($=n.RGB9_E5),H===n.UNSIGNED_INT_10F_11F_11F_REV&&($=n.R11F_G11F_B10F)),E===n.RGBA){let K=ut?gs:Kt.getTransfer(Q);H===n.FLOAT&&($=n.RGBA32F),H===n.HALF_FLOAT&&($=n.RGBA16F),H===n.UNSIGNED_BYTE&&($=K===oe?n.SRGB8_ALPHA8:n.RGBA8),H===n.UNSIGNED_SHORT&&pt&&($=pt.RGBA16_EXT),H===n.SHORT&&pt&&($=pt.RGBA16_SNORM_EXT),H===n.UNSIGNED_SHORT_4_4_4_4&&($=n.RGBA4),H===n.UNSIGNED_SHORT_5_5_5_1&&($=n.RGB5_A1)}return($===n.R16F||$===n.R32F||$===n.RG16F||$===n.RG32F||$===n.RGBA16F||$===n.RGBA32F)&&t.get("EXT_color_buffer_float"),$}function _(L,E){let H;return L?E===null||E===vi||E===An?H=n.DEPTH24_STENCIL8:E===ai?H=n.DEPTH32F_STENCIL8:E===is&&(H=n.DEPTH24_STENCIL8,Ot("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):E===null||E===vi||E===An?H=n.DEPTH_COMPONENT24:E===ai?H=n.DEPTH_COMPONENT32F:E===is&&(H=n.DEPTH_COMPONENT16),H}function S(L,E){return b(L)===!0||L.isFramebufferTexture&&L.minFilter!==ye&&L.minFilter!==Ke?Math.log2(Math.max(E.width,E.height))+1:L.mipmaps.length>0?L.mipmaps.length:L.isCompressedTexture&&Array.isArray(L.image)?E.mipmaps.length:1}function I(L){let E=new WeakRef(L);i.get(L).__ref=E,g.add(E),x.register(L,E,E)}function w(L){let E=i.get(L).__ref;E!==void 0&&(g.delete(E),x.unregister(E))}function R(L){C(L.target)}function P(L){D(L.target)}function C(L){L.removeEventListener("dispose",R),w(L),k(L),L.isVideoTexture&&h.delete(L),L.isHTMLTexture&&u.delete(L)}function D(L){L.removeEventListener("dispose",P),w(L),X(L)}function N(){for(let L of g){let E=L.deref();E!==void 0&&(E.isRenderTarget===!0?D(E):C(E))}g.clear(),u.clear()}function k(L){let E=i.get(L);if(E.__webglInit===void 0)return;let H=L.source,tt=p.get(H);if(tt){let Q=tt[E.__cacheKey];Q.usedTimes--,Q.usedTimes===0&&z(L),Object.keys(tt).length===0&&p.delete(H)}i.remove(L)}function z(L){let E=i.get(L);n.deleteTexture(E.__webglTexture);let H=L.source,tt=p.get(H);delete tt[E.__cacheKey],a.memory.textures--}function X(L){let E=i.get(L);E.__depthDisposeCallback&&E.__depthDisposeCallback();let H=L.depthTexture;if(H&&H.renderTarget===L&&C(H),L.isWebGLCubeRenderTarget)for(let Q=0;Q<6;Q++){if(Array.isArray(E.__webglFramebuffer[Q]))for(let ut=0;ut<E.__webglFramebuffer[Q].length;ut++)n.deleteFramebuffer(E.__webglFramebuffer[Q][ut]);else n.deleteFramebuffer(E.__webglFramebuffer[Q]);E.__webglDepthbuffer&&n.deleteRenderbuffer(E.__webglDepthbuffer[Q])}else{if(Array.isArray(E.__webglFramebuffer))for(let Q=0;Q<E.__webglFramebuffer.length;Q++)n.deleteFramebuffer(E.__webglFramebuffer[Q]);else n.deleteFramebuffer(E.__webglFramebuffer);if(E.__webglDepthbuffer&&n.deleteRenderbuffer(E.__webglDepthbuffer),E.__webglMultisampledFramebuffer&&n.deleteFramebuffer(E.__webglMultisampledFramebuffer),E.__webglColorRenderbuffer)for(let Q=0;Q<E.__webglColorRenderbuffer.length;Q++)E.__webglColorRenderbuffer[Q]&&n.deleteRenderbuffer(E.__webglColorRenderbuffer[Q]);E.__webglDepthRenderbuffer&&n.deleteRenderbuffer(E.__webglDepthRenderbuffer)}let tt=L.textures;for(let Q=0,ut=tt.length;Q<ut;Q++){let pt=i.get(tt[Q]);pt.__webglTexture&&(n.deleteTexture(pt.__webglTexture),a.memory.textures--),i.remove(tt[Q])}i.remove(L)}let G=0;function Y(){G=0}function et(){return G}function ot(L){G=L}function It(){let L=G;return L>=s.maxTextures&&Ot("WebGLTextures: Trying to use "+(L+1)+" texture units while this GPU supports only "+s.maxTextures),G+=1,L}function Z(L){let E=[];return E.push(L.wrapS),E.push(L.wrapT),E.push(L.wrapR||0),E.push(L.magFilter),E.push(L.minFilter),E.push(L.anisotropy),E.push(L.internalFormat),E.push(L.format),E.push(L.type),E.push(L.generateMipmaps),E.push(L.mipmapsAutoUpdate),E.push(L.premultiplyAlpha),E.push(L.flipY),E.push(L.unpackAlignment),E.push(L.colorSpace),E.join()}function st(L,E){let H=i.get(L);if(L.isVideoTexture&&xe(L),L.isRenderTargetTexture===!1&&L.isExternalTexture!==!0&&L.version>0&&H.__version!==L.version){let tt=L.image;if(tt===null)Ot("WebGLRenderer: Texture marked for update but no image data found.");else if(tt.complete===!1)Ot("WebGLRenderer: Texture marked for update but image is incomplete");else{ce(H,L,E);return}}else L.isExternalTexture&&(H.__webglTexture=L.sourceTexture?L.sourceTexture:null);e.bindTexture(n.TEXTURE_2D,H.__webglTexture,n.TEXTURE0+E)}function ht(L,E){let H=i.get(L);if(L.isRenderTargetTexture===!1&&L.version>0&&H.__version!==L.version){ce(H,L,E);return}else L.isExternalTexture&&(H.__webglTexture=L.sourceTexture?L.sourceTexture:null);e.bindTexture(n.TEXTURE_2D_ARRAY,H.__webglTexture,n.TEXTURE0+E)}function ft(L,E){let H=i.get(L);if(L.isRenderTargetTexture===!1&&L.version>0&&H.__version!==L.version){ce(H,L,E);return}e.bindTexture(n.TEXTURE_3D,H.__webglTexture,n.TEXTURE0+E)}function at(L,E){let H=i.get(L);if(L.version>0&&H.__version!==L.version){Ne(H,L,E);return}e.bindTexture(n.TEXTURE_CUBE_MAP,H.__webglTexture,n.TEXTURE0+E)}let St={[Gi]:n.REPEAT,[Ti]:n.CLAMP_TO_EDGE,[zr]:n.MIRRORED_REPEAT},Jt={[ye]:n.NEAREST,[ua]:n.NEAREST_MIPMAP_NEAREST,[dl]:n.NEAREST_MIPMAP_LINEAR,[Ke]:n.LINEAR,[rh]:n.LINEAR_MIPMAP_NEAREST,[Tn]:n.LINEAR_MIPMAP_LINEAR},wt={[ch]:n.NEVER,[Ml]:n.ALWAYS,[hh]:n.LESS,[vl]:n.LEQUAL,[uh]:n.EQUAL,[yl]:n.GEQUAL,[dh]:n.GREATER,[fh]:n.NOTEQUAL};function jt(L,E){let H=E.magFilter,tt=E.minFilter;if(E.type===ai&&E.format!==wi&&E.format!==Pi&&t.has("OES_texture_float_linear")===!1&&((H!==ye||tt!==ye&&tt!==ua)&&Ai("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),H=ye,tt=tt!==ye&&tt!==Ke&&E.mipmaps.length>0?ua:ye),n.texParameteri(L,n.TEXTURE_WRAP_S,St[E.wrapS]),n.texParameteri(L,n.TEXTURE_WRAP_T,St[E.wrapT]),(L===n.TEXTURE_3D||L===n.TEXTURE_2D_ARRAY)&&n.texParameteri(L,n.TEXTURE_WRAP_R,St[E.wrapR]),n.texParameteri(L,n.TEXTURE_MAG_FILTER,Jt[H]),n.texParameteri(L,n.TEXTURE_MIN_FILTER,Jt[tt]),E.compareFunction&&(n.texParameteri(L,n.TEXTURE_COMPARE_MODE,n.COMPARE_REF_TO_TEXTURE),n.texParameteri(L,n.TEXTURE_COMPARE_FUNC,wt[E.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(E.magFilter===ye||E.minFilter!==dl&&E.minFilter!==Tn||E.type===ai&&t.has("OES_texture_float_linear")===!1)return;if(E.anisotropy>1||i.get(E).__currentAnisotropy){let Q=t.get("EXT_texture_filter_anisotropic");n.texParameterf(L,Q.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(E.anisotropy,s.getMaxAnisotropy())),i.get(E).__currentAnisotropy=E.anisotropy}}}function re(L,E){let H=!1;L.__webglInit===void 0&&(L.__webglInit=!0,E.addEventListener("dispose",R),I(E));let tt=E.source,Q=p.get(tt);Q===void 0&&(Q={},p.set(tt,Q));let ut=Z(E);if(ut!==L.__cacheKey){Q[ut]===void 0&&(Q[ut]={texture:n.createTexture(),usedTimes:0},a.memory.textures++,H=!0),Q[ut].usedTimes++;let pt=Q[L.__cacheKey];pt!==void 0&&(Q[L.__cacheKey].usedTimes--,pt.usedTimes===0&&z(E)),L.__cacheKey=ut,L.__webglTexture=Q[ut].texture}return H}function Ht(L,E,H){return Math.floor(Math.floor(L/H)/E)}function be(L,E,H,tt){let ut=L.updateRanges;if(ut.length===0)e.texSubImage2D(n.TEXTURE_2D,0,0,0,E.width,E.height,H,tt,E.data);else{ut.sort((bt,U)=>bt.start-U.start);let pt=0;for(let bt=1;bt<ut.length;bt++){let U=ut[pt],J=ut[bt],it=U.start+U.count,lt=Ht(J.start,E.width,4),_t=Ht(U.start,E.width,4);J.start<=it+1&&lt===_t&&Ht(J.start+J.count-1,E.width,4)===lt?U.count=Math.max(U.count,J.start+J.count-U.start):(++pt,ut[pt]=J)}ut.length=pt+1;let $=e.getParameter(n.UNPACK_ROW_LENGTH),K=e.getParameter(n.UNPACK_SKIP_PIXELS),dt=e.getParameter(n.UNPACK_SKIP_ROWS);e.pixelStorei(n.UNPACK_ROW_LENGTH,E.width);for(let bt=0,U=ut.length;bt<U;bt++){let J=ut[bt],it=Math.floor(J.start/4),lt=Math.ceil(J.count/4),_t=it%E.width,xt=Math.floor(it/E.width),Dt=lt,nt=1;e.pixelStorei(n.UNPACK_SKIP_PIXELS,_t),e.pixelStorei(n.UNPACK_SKIP_ROWS,xt),e.texSubImage2D(n.TEXTURE_2D,0,_t,xt,Dt,nt,H,tt,E.data)}L.clearUpdateRanges(),e.pixelStorei(n.UNPACK_ROW_LENGTH,$),e.pixelStorei(n.UNPACK_SKIP_PIXELS,K),e.pixelStorei(n.UNPACK_SKIP_ROWS,dt)}}function ce(L,E,H){let tt=n.TEXTURE_2D;(E.isDataArrayTexture||E.isCompressedArrayTexture)&&(tt=n.TEXTURE_2D_ARRAY),E.isData3DTexture&&(tt=n.TEXTURE_3D);let Q=re(L,E),ut=E.source;e.bindTexture(tt,L.__webglTexture,n.TEXTURE0+H);let pt=i.get(ut);if(ut.version!==pt.__version||Q===!0){if(e.activeTexture(n.TEXTURE0+H),(typeof ImageBitmap<"u"&&E.image instanceof ImageBitmap)===!1){let nt=Kt.getPrimaries(Kt.workingColorSpace),Vt=E.colorSpace===Yi?null:Kt.getPrimaries(E.colorSpace),Ct=E.colorSpace===Yi||nt===Vt?n.NONE:n.BROWSER_DEFAULT_WEBGL;e.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,E.flipY),e.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,E.premultiplyAlpha),e.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,Ct)}e.pixelStorei(n.UNPACK_ALIGNMENT,E.unpackAlignment);let K=v(E.image,!1,s.maxTextureSize);K=Pt(E,K);let dt=r.convert(E.format,E.colorSpace),bt=r.convert(E.type),U=M(E.internalFormat,dt,bt,E.normalized,E.colorSpace,E.isVideoTexture);jt(tt,E);let J,it=E.mipmaps,lt=E.isVideoTexture!==!0,_t=pt.__version===void 0||Q===!0,xt=ut.dataReady,Dt=S(E,K);if(E.isDepthTexture)U=_(E.format===Pi,E.type),_t&&(lt?e.texStorage2D(n.TEXTURE_2D,1,U,K.width,K.height):e.texImage2D(n.TEXTURE_2D,0,U,K.width,K.height,0,dt,bt,null));else if(E.isDataTexture)if(it.length>0){lt&&_t&&e.texStorage2D(n.TEXTURE_2D,Dt,U,it[0].width,it[0].height);for(let nt=0,Vt=it.length;nt<Vt;nt++)J=it[nt],lt?xt&&e.texSubImage2D(n.TEXTURE_2D,nt,0,0,J.width,J.height,dt,bt,J.data):e.texImage2D(n.TEXTURE_2D,nt,U,J.width,J.height,0,dt,bt,J.data);E.generateMipmaps=!1}else lt?(_t&&e.texStorage2D(n.TEXTURE_2D,Dt,U,K.width,K.height),xt&&be(E,K,dt,bt)):e.texImage2D(n.TEXTURE_2D,0,U,K.width,K.height,0,dt,bt,K.data);else if(E.isCompressedTexture)if(E.isCompressedArrayTexture){lt&&_t&&e.texStorage3D(n.TEXTURE_2D_ARRAY,Dt,U,it[0].width,it[0].height,K.depth);for(let nt=0,Vt=it.length;nt<Vt;nt++)if(J=it[nt],E.format!==Mi)if(dt!==null)if(lt){if(xt)if(E.layerUpdates.size>0){let Ct=Rl(J.width,J.height,E.format,E.type);for(let vt of E.layerUpdates){let Xt=J.data.subarray(vt*Ct/J.data.BYTES_PER_ELEMENT,(vt+1)*Ct/J.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,nt,0,0,vt,J.width,J.height,1,dt,Xt)}}else e.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,nt,0,0,0,J.width,J.height,K.depth,dt,J.data)}else e.compressedTexImage3D(n.TEXTURE_2D_ARRAY,nt,U,J.width,J.height,K.depth,0,J.data,0,0);else Ot("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else lt?xt&&e.texSubImage3D(n.TEXTURE_2D_ARRAY,nt,0,0,0,J.width,J.height,K.depth,dt,bt,J.data):e.texImage3D(n.TEXTURE_2D_ARRAY,nt,U,J.width,J.height,K.depth,0,dt,bt,J.data);E.layerUpdates.size>0&&E.clearLayerUpdates()}else{lt&&_t&&e.texStorage2D(n.TEXTURE_2D,Dt,U,it[0].width,it[0].height);for(let nt=0,Vt=it.length;nt<Vt;nt++)J=it[nt],E.format!==Mi?dt!==null?lt?xt&&e.compressedTexSubImage2D(n.TEXTURE_2D,nt,0,0,J.width,J.height,dt,J.data):e.compressedTexImage2D(n.TEXTURE_2D,nt,U,J.width,J.height,0,J.data):Ot("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):lt?xt&&e.texSubImage2D(n.TEXTURE_2D,nt,0,0,J.width,J.height,dt,bt,J.data):e.texImage2D(n.TEXTURE_2D,nt,U,J.width,J.height,0,dt,bt,J.data)}else if(E.isDataArrayTexture)if(lt){if(_t&&e.texStorage3D(n.TEXTURE_2D_ARRAY,Dt,U,K.width,K.height,K.depth),xt)if(E.layerUpdates.size>0){let nt=Rl(K.width,K.height,E.format,E.type);for(let Vt of E.layerUpdates){let Ct=K.data.subarray(Vt*nt/K.data.BYTES_PER_ELEMENT,(Vt+1)*nt/K.data.BYTES_PER_ELEMENT);e.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,Vt,K.width,K.height,1,dt,bt,Ct)}E.clearLayerUpdates()}else e.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,0,K.width,K.height,K.depth,dt,bt,K.data)}else e.texImage3D(n.TEXTURE_2D_ARRAY,0,U,K.width,K.height,K.depth,0,dt,bt,K.data);else if(E.isData3DTexture)lt?(_t&&e.texStorage3D(n.TEXTURE_3D,Dt,U,K.width,K.height,K.depth),xt&&e.texSubImage3D(n.TEXTURE_3D,0,0,0,0,K.width,K.height,K.depth,dt,bt,K.data)):e.texImage3D(n.TEXTURE_3D,0,U,K.width,K.height,K.depth,0,dt,bt,K.data);else if(E.isFramebufferTexture){if(_t)if(lt)e.texStorage2D(n.TEXTURE_2D,Dt,U,K.width,K.height);else{let nt=K.width,Vt=K.height;for(let Ct=0;Ct<Dt;Ct++)e.texImage2D(n.TEXTURE_2D,Ct,U,nt,Vt,0,dt,bt,null),nt>>=1,Vt>>=1}}else if(E.isHTMLTexture){if(typeof n.texElementSubImage2D=="function"){let nt=n.canvas;if(nt.getAttribute("content")!=="drawable"&&nt.setAttribute("content","drawable"),K.hasAttribute("drawable")||K.setAttribute("drawable",""),K.parentNode!==nt){nt.appendChild(K),u.add(E),nt.onpaint=Xt=>{let Te=Xt.changedElements;for(let ui of u)Te.includes(ui.image)&&(ui.needsUpdate=!0)},nt.requestPaint();return}let Vt;try{Vt=nt.getElementImageDefaultSize(K)}catch(Xt){if(Xt.name!=="InvalidStateError")throw Xt;nt.requestPaint();return}let Ct=Math.ceil(Vt.width),vt=Math.ceil(Vt.height);if(Ct===0||vt===0)return;(_t||L.__width!==Ct||L.__height!==vt)&&(e.texImage2D(n.TEXTURE_2D,0,n.RGBA8,Ct,vt,0,n.RGBA,n.UNSIGNED_BYTE,null),L.__width=Ct,L.__height=vt),n.texElementSubImage2D(n.TEXTURE_2D,0,0,0,K,{width:Ct,height:vt}),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE)}}else if(it.length>0){if(lt&&_t){let nt=Ut(it[0]);e.texStorage2D(n.TEXTURE_2D,Dt,U,nt.width,nt.height)}for(let nt=0,Vt=it.length;nt<Vt;nt++)J=it[nt],lt?xt&&e.texSubImage2D(n.TEXTURE_2D,nt,0,0,dt,bt,J):e.texImage2D(n.TEXTURE_2D,nt,U,dt,bt,J);E.generateMipmaps=!1}else if(lt){if(_t){let nt=Ut(K);e.texStorage2D(n.TEXTURE_2D,Dt,U,nt.width,nt.height)}xt&&e.texSubImage2D(n.TEXTURE_2D,0,0,0,dt,bt,K)}else e.texImage2D(n.TEXTURE_2D,0,U,dt,bt,K);b(E)&&E.mipmapsAutoUpdate===!0&&y(tt),pt.__version=ut.version,E.onUpdate&&E.onUpdate(E)}L.__version=E.version}function Ne(L,E,H){if(E.image.length!==6)return;let tt=re(L,E),Q=E.source;e.bindTexture(n.TEXTURE_CUBE_MAP,L.__webglTexture,n.TEXTURE0+H);let ut=i.get(Q);if(Q.version!==ut.__version||tt===!0){e.activeTexture(n.TEXTURE0+H);let pt=Kt.getPrimaries(Kt.workingColorSpace),$=E.colorSpace===Yi?null:Kt.getPrimaries(E.colorSpace),K=E.colorSpace===Yi||pt===$?n.NONE:n.BROWSER_DEFAULT_WEBGL;e.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,E.flipY),e.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,E.premultiplyAlpha),e.pixelStorei(n.UNPACK_ALIGNMENT,E.unpackAlignment),e.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,K);let dt=E.isCompressedTexture||E.image[0].isCompressedTexture,bt=E.image[0]&&E.image[0].isDataTexture,U=[];for(let vt=0;vt<6;vt++)!dt&&!bt?U[vt]=v(E.image[vt],!0,s.maxCubemapSize):U[vt]=bt?E.image[vt].image:E.image[vt],U[vt]=Pt(E,U[vt]);let J=U[0],it=r.convert(E.format,E.colorSpace),lt=r.convert(E.type),_t=M(E.internalFormat,it,lt,E.normalized,E.colorSpace),xt=E.isVideoTexture!==!0,Dt=ut.__version===void 0||tt===!0,nt=Q.dataReady,Vt=S(E,J);jt(n.TEXTURE_CUBE_MAP,E);let Ct;if(E.isDepthTexture){if(_t=_(E.format===Pi,E.type),Dt)if(xt)e.texStorage2D(n.TEXTURE_CUBE_MAP,1,_t,J.width,J.height);else for(let vt=0;vt<6;vt++)e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,0,_t,J.width,J.height,0,it,lt,null)}else if(dt){xt&&Dt&&e.texStorage2D(n.TEXTURE_CUBE_MAP,Vt,_t,J.width,J.height);for(let vt=0;vt<6;vt++){Ct=U[vt].mipmaps;for(let Xt=0;Xt<Ct.length;Xt++){let Te=Ct[Xt];E.format!==Mi?it!==null?xt?nt&&e.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,Xt,0,0,Te.width,Te.height,it,Te.data):e.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,Xt,_t,Te.width,Te.height,0,Te.data):Ot("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):xt?nt&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,Xt,0,0,Te.width,Te.height,it,lt,Te.data):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,Xt,_t,Te.width,Te.height,0,it,lt,Te.data)}}}else{if(Ct=E.mipmaps,xt&&Dt){Ct.length>0&&Vt++;let vt=Ut(U[0]);e.texStorage2D(n.TEXTURE_CUBE_MAP,Vt,_t,vt.width,vt.height)}for(let vt=0;vt<6;vt++)if(bt){xt?nt&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,0,0,0,U[vt].width,U[vt].height,it,lt,U[vt].data):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,0,_t,U[vt].width,U[vt].height,0,it,lt,U[vt].data);for(let Xt=0;Xt<Ct.length;Xt++){let ui=Ct[Xt].image[vt].image;xt?nt&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,Xt+1,0,0,ui.width,ui.height,it,lt,ui.data):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,Xt+1,_t,ui.width,ui.height,0,it,lt,ui.data)}}else{xt?nt&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,0,0,0,it,lt,U[vt]):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,0,_t,it,lt,U[vt]);for(let Xt=0;Xt<Ct.length;Xt++){let Te=Ct[Xt];xt?nt&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,Xt+1,0,0,it,lt,Te.image[vt]):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+vt,Xt+1,_t,it,lt,Te.image[vt])}}}b(E)&&E.mipmapsAutoUpdate===!0&&y(n.TEXTURE_CUBE_MAP),ut.__version=Q.version,E.onUpdate&&E.onUpdate(E)}L.__version=E.version}function ae(L,E,H,tt,Q,ut){let pt=r.convert(H.format,H.colorSpace),$=r.convert(H.type),K=M(H.internalFormat,pt,$,H.normalized,H.colorSpace),dt=i.get(E),bt=i.get(H);if(bt.__renderTarget=E,!dt.__hasExternalTextures){let U=Math.max(1,E.width>>ut),J=Math.max(1,E.height>>ut);Q===n.TEXTURE_3D||Q===n.TEXTURE_2D_ARRAY?e.texImage3D(Q,ut,K,U,J,E.depth,0,pt,$,null):e.texImage2D(Q,ut,K,U,J,0,pt,$,null)}e.bindFramebuffer(n.FRAMEBUFFER,L),ct(E)?o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,tt,Q,bt.__webglTexture,0,qt(E)):(Q===n.TEXTURE_2D||Q>=n.TEXTURE_CUBE_MAP_POSITIVE_X&&Q<=n.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&n.framebufferTexture2D(n.FRAMEBUFFER,tt,Q,bt.__webglTexture,ut),e.bindFramebuffer(n.FRAMEBUFFER,null)}function Pe(L,E,H){if(n.bindRenderbuffer(n.RENDERBUFFER,L),E.depthBuffer){let tt=E.depthTexture,Q=tt&&tt.isDepthTexture?tt.type:null,ut=_(E.stencilBuffer,Q),pt=E.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;ct(E)?o.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,qt(E),ut,E.width,E.height):H?n.renderbufferStorageMultisample(n.RENDERBUFFER,qt(E),ut,E.width,E.height):n.renderbufferStorage(n.RENDERBUFFER,ut,E.width,E.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,pt,n.RENDERBUFFER,L)}else{let tt=E.textures;for(let Q=0;Q<tt.length;Q++){let ut=tt[Q],pt=r.convert(ut.format,ut.colorSpace),$=r.convert(ut.type),K=M(ut.internalFormat,pt,$,ut.normalized,ut.colorSpace);ct(E)?o.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,qt(E),K,E.width,E.height):H?n.renderbufferStorageMultisample(n.RENDERBUFFER,qt(E),K,E.width,E.height):n.renderbufferStorage(n.RENDERBUFFER,K,E.width,E.height)}}n.bindRenderbuffer(n.RENDERBUFFER,null)}function de(L,E,H){let tt=E.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(n.FRAMEBUFFER,L),!(E.depthTexture&&E.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let Q=i.get(E.depthTexture);Q.__renderTarget=E;let ut=tt?E.depthTexture.image[0]:E.depthTexture.image;(!Q.__webglTexture||ut.width!==E.width||ut.height!==E.height)&&(ut.width=E.width,ut.height=E.height,E.depthTexture.needsUpdate=!0),tt?at(E.depthTexture,0):st(E.depthTexture,0);let pt=Q.__webglTexture,$=qt(E),K=tt?n.TEXTURE_CUBE_MAP_POSITIVE_X+H:n.TEXTURE_2D,dt=E.depthTexture.format===Pi?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;if(E.depthTexture.format===wi)ct(E)?o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,dt,K,pt,0,$):n.framebufferTexture2D(n.FRAMEBUFFER,dt,K,pt,0);else if(E.depthTexture.format===Pi)ct(E)?o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,dt,K,pt,0,$):n.framebufferTexture2D(n.FRAMEBUFFER,dt,K,pt,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function Rt(L){let E=i.get(L),H=L.isWebGLCubeRenderTarget===!0;if(E.__boundDepthTexture!==L.depthTexture){let tt=L.depthTexture;if(E.__depthDisposeCallback&&E.__depthDisposeCallback(),tt){let Q=()=>{delete E.__boundDepthTexture,delete E.__depthDisposeCallback,tt.removeEventListener("dispose",Q)};tt.addEventListener("dispose",Q),E.__depthDisposeCallback=Q}E.__boundDepthTexture=tt}if(L.depthTexture&&!E.__autoAllocateDepthBuffer)if(H)for(let tt=0;tt<6;tt++)de(E.__webglFramebuffer[tt],L,tt);else L.texture.mipmaps.length>0?de(E.__webglFramebuffer[0],L,0):de(E.__webglFramebuffer,L,0);else if(H){E.__webglDepthbuffer=[];for(let tt=0;tt<6;tt++)if(e.bindFramebuffer(n.FRAMEBUFFER,E.__webglFramebuffer[tt]),E.__webglDepthbuffer[tt]===void 0)E.__webglDepthbuffer[tt]=n.createRenderbuffer(),Pe(E.__webglDepthbuffer[tt],L,!1);else{let Q=L.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,ut=E.__webglDepthbuffer[tt];n.bindRenderbuffer(n.RENDERBUFFER,ut),n.framebufferRenderbuffer(n.FRAMEBUFFER,Q,n.RENDERBUFFER,ut)}}else if(L.texture.mipmaps.length>0?e.bindFramebuffer(n.FRAMEBUFFER,E.__webglFramebuffer[0]):e.bindFramebuffer(n.FRAMEBUFFER,E.__webglFramebuffer),E.__webglDepthbuffer===void 0)E.__webglDepthbuffer=n.createRenderbuffer(),Pe(E.__webglDepthbuffer,L,!1);else{let Q=L.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,ut=E.__webglDepthbuffer;n.bindRenderbuffer(n.RENDERBUFFER,ut),n.framebufferRenderbuffer(n.FRAMEBUFFER,Q,n.RENDERBUFFER,ut)}e.bindFramebuffer(n.FRAMEBUFFER,null)}function Wt(L,E,H){let tt=i.get(L);E!==void 0&&ae(tt.__webglFramebuffer,L,L.texture,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,0),H!==void 0&&Rt(L)}function he(L){let E=L.texture,H=i.get(L),tt=i.get(E);L.addEventListener("dispose",P),I(L);let Q=L.textures,ut=L.isWebGLCubeRenderTarget===!0,pt=Q.length>1;if(pt||(tt.__webglTexture===void 0&&(tt.__webglTexture=n.createTexture()),tt.__version=E.version,a.memory.textures++),ut){H.__webglFramebuffer=[];for(let $=0;$<6;$++)if(E.mipmaps.length>0){H.__webglFramebuffer[$]=[];for(let K=0;K<E.mipmaps.length;K++)H.__webglFramebuffer[$][K]=n.createFramebuffer()}else H.__webglFramebuffer[$]=n.createFramebuffer()}else{if(E.mipmaps.length>0){H.__webglFramebuffer=[];for(let $=0;$<E.mipmaps.length;$++)H.__webglFramebuffer[$]=n.createFramebuffer()}else H.__webglFramebuffer=n.createFramebuffer();if(pt)for(let $=0,K=Q.length;$<K;$++){let dt=i.get(Q[$]);dt.__webglTexture===void 0&&(dt.__webglTexture=n.createTexture(),a.memory.textures++)}if(L.samples>0&&ct(L)===!1){H.__webglMultisampledFramebuffer=n.createFramebuffer(),H.__webglColorRenderbuffer=[],e.bindFramebuffer(n.FRAMEBUFFER,H.__webglMultisampledFramebuffer);for(let $=0;$<Q.length;$++){let K=Q[$];H.__webglColorRenderbuffer[$]=n.createRenderbuffer(),n.bindRenderbuffer(n.RENDERBUFFER,H.__webglColorRenderbuffer[$]);let dt=r.convert(K.format,K.colorSpace),bt=r.convert(K.type),U=M(K.internalFormat,dt,bt,K.normalized,K.colorSpace,L.isXRRenderTarget===!0),J=qt(L);n.renderbufferStorageMultisample(n.RENDERBUFFER,J,U,L.width,L.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+$,n.RENDERBUFFER,H.__webglColorRenderbuffer[$])}n.bindRenderbuffer(n.RENDERBUFFER,null),L.depthBuffer&&(H.__webglDepthRenderbuffer=n.createRenderbuffer(),Pe(H.__webglDepthRenderbuffer,L,!0)),e.bindFramebuffer(n.FRAMEBUFFER,null)}}if(ut){e.bindTexture(n.TEXTURE_CUBE_MAP,tt.__webglTexture),jt(n.TEXTURE_CUBE_MAP,E);for(let $=0;$<6;$++)if(E.mipmaps.length>0)for(let K=0;K<E.mipmaps.length;K++)ae(H.__webglFramebuffer[$][K],L,E,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+$,K);else ae(H.__webglFramebuffer[$],L,E,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+$,0);b(E)?y(n.TEXTURE_CUBE_MAP):E.mipmaps.length>0&&n.texParameteri(n.TEXTURE_CUBE_MAP,n.TEXTURE_MAX_LEVEL,E.mipmaps.length-1),e.unbindTexture()}else if(pt){for(let $=0,K=Q.length;$<K;$++){let dt=Q[$],bt=i.get(dt),U=n.TEXTURE_2D;(L.isWebGL3DRenderTarget||L.isWebGLArrayRenderTarget)&&(U=L.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),e.bindTexture(U,bt.__webglTexture),jt(U,dt),ae(H.__webglFramebuffer,L,dt,n.COLOR_ATTACHMENT0+$,U,0),b(dt)&&y(U)}e.unbindTexture()}else{let $=n.TEXTURE_2D;if((L.isWebGL3DRenderTarget||L.isWebGLArrayRenderTarget)&&($=L.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),e.bindTexture($,tt.__webglTexture),jt($,E),E.mipmaps.length>0)for(let K=0;K<E.mipmaps.length;K++)ae(H.__webglFramebuffer[K],L,E,n.COLOR_ATTACHMENT0,$,K);else ae(H.__webglFramebuffer,L,E,n.COLOR_ATTACHMENT0,$,0);b(E)?y($):E.mipmaps.length>0&&n.texParameteri($,n.TEXTURE_MAX_LEVEL,E.mipmaps.length-1),e.unbindTexture()}L.depthBuffer&&Rt(L)}function B(L){let E=L.textures;for(let H=0,tt=E.length;H<tt;H++){let Q=E[H];if(b(Q)&&Q.mipmapsAutoUpdate===!0){let ut=A(L),pt=i.get(Q).__webglTexture;e.bindTexture(ut,pt),y(ut),e.unbindTexture()}}}let Me=[];function ee(L){if(L.samples>0){if(ct(L)===!1){let E=L.textures,H=L.width,tt=L.height,Q=n.COLOR_BUFFER_BIT,ut=L.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,pt=i.get(L),$=E.length>1;if($)for(let dt=0;dt<E.length;dt++)e.bindFramebuffer(n.FRAMEBUFFER,pt.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+dt,n.RENDERBUFFER,null),e.bindFramebuffer(n.FRAMEBUFFER,pt.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+dt,n.TEXTURE_2D,null,0);e.bindFramebuffer(n.READ_FRAMEBUFFER,pt.__webglMultisampledFramebuffer),L.texture.mipmaps.length>0?e.bindFramebuffer(n.DRAW_FRAMEBUFFER,pt.__webglFramebuffer[0]):e.bindFramebuffer(n.DRAW_FRAMEBUFFER,pt.__webglFramebuffer);for(let dt=0;dt<E.length;dt++){if(L.resolveDepthBuffer&&(L.depthBuffer&&(Q|=n.DEPTH_BUFFER_BIT),L.stencilBuffer&&L.resolveStencilBuffer&&(Q|=n.STENCIL_BUFFER_BIT)),$){n.framebufferRenderbuffer(n.READ_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.RENDERBUFFER,pt.__webglColorRenderbuffer[dt]);let bt=i.get(E[dt]).__webglTexture;n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,bt,0)}n.blitFramebuffer(0,0,H,tt,0,0,H,tt,Q,n.NEAREST),l===!0&&(Me.length=0,Me.push(n.COLOR_ATTACHMENT0+dt),L.depthBuffer&&L.storeMultisampledDepthBuffer===!1&&Me.push(ut),n.invalidateFramebuffer(n.READ_FRAMEBUFFER,Me))}if(e.bindFramebuffer(n.READ_FRAMEBUFFER,null),e.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),$)for(let dt=0;dt<E.length;dt++){e.bindFramebuffer(n.FRAMEBUFFER,pt.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+dt,n.RENDERBUFFER,pt.__webglColorRenderbuffer[dt]);let bt=i.get(E[dt]).__webglTexture;e.bindFramebuffer(n.FRAMEBUFFER,pt.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+dt,n.TEXTURE_2D,bt,0)}e.bindFramebuffer(n.DRAW_FRAMEBUFFER,pt.__webglMultisampledFramebuffer)}else if(L.depthBuffer&&L.storeMultisampledDepthBuffer===!1&&l){let E=L.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,[E])}}}function qt(L){return Math.min(s.maxSamples,L.samples)}function ct(L){let E=i.get(L);return L.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&E.__useRenderToTexture!==!1}function xe(L){let E=a.render.frame;h.get(L)!==E&&(h.set(L,E),L.update())}function Pt(L,E){let H=L.colorSpace,tt=L.format,Q=L.type;return L.isCompressedTexture===!0||L.isVideoTexture===!0||H!==ms&&H!==Yi&&(Kt.getTransfer(H)===oe?(tt!==Mi||Q!==je)&&Ot("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Nt("WebGLTextures: Unsupported texture color space:",H)),E}function Ut(L){return typeof HTMLImageElement<"u"&&L instanceof HTMLImageElement?(c.width=L.naturalWidth||L.width,c.height=L.naturalHeight||L.height):typeof VideoFrame<"u"&&L instanceof VideoFrame?(c.width=L.displayWidth,c.height=L.displayHeight):(c.width=L.width,c.height=L.height),c}this.allocateTextureUnit=It,this.resetTextureUnits=Y,this.getTextureUnits=et,this.setTextureUnits=ot,this.setTexture2D=st,this.setTexture2DArray=ht,this.setTexture3D=ft,this.setTextureCube=at,this.rebindTextures=Wt,this.setupRenderTarget=he,this.updateRenderTargetMipmap=B,this.updateMultisampleRenderTarget=ee,this.setupDepthRenderbuffer=Rt,this.setupFrameBufferTexture=ae,this.useMultisampledRTT=ct,this.dispose=N}function $0(n,t){function e(i,s=Yi){let r,a=Kt.getTransfer(s);if(i===je)return n.UNSIGNED_BYTE;if(i===fa)return n.UNSIGNED_SHORT_4_4_4_4;if(i===pa)return n.UNSIGNED_SHORT_5_5_5_1;if(i===ml)return n.UNSIGNED_INT_5_9_9_9_REV;if(i===gl)return n.UNSIGNED_INT_10F_11F_11F_REV;if(i===fl)return n.BYTE;if(i===pl)return n.SHORT;if(i===is)return n.UNSIGNED_SHORT;if(i===da)return n.INT;if(i===vi)return n.UNSIGNED_INT;if(i===ai)return n.FLOAT;if(i===yi)return n.HALF_FLOAT;if(i===_l)return n.ALPHA;if(i===xl)return n.RGB;if(i===Mi)return n.RGBA;if(i===wi)return n.DEPTH_COMPONENT;if(i===Pi)return n.DEPTH_STENCIL;if(i===ma)return n.RED;if(i===ga)return n.RED_INTEGER;if(i===cn)return n.RG;if(i===_a)return n.RG_INTEGER;if(i===xa)return n.RGBA_INTEGER;if(i===Gs||i===Hs||i===Vs||i===Ws)if(a===oe)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===Gs)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===Hs)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===Vs)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===Ws)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===Gs)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===Hs)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===Vs)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===Ws)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===va||i===ya||i===Ma||i===Sa)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===va)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===ya)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===Ma)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Sa)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===ba||i===Ea||i===Ta||i===Aa||i===wa||i===Xs||i===Ra)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(i===ba||i===Ea)return a===oe?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===Ta)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(i===Aa)return r.COMPRESSED_R11_EAC;if(i===wa)return r.COMPRESSED_SIGNED_R11_EAC;if(i===Xs)return r.COMPRESSED_RG11_EAC;if(i===Ra)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(i===Ca||i===Ia||i===La||i===Pa||i===Da||i===Na||i===Ua||i===Fa||i===Oa||i===Ba||i===za||i===ka||i===Ga||i===Ha)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(i===Ca)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===Ia)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===La)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===Pa)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===Da)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===Na)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===Ua)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===Fa)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===Oa)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===Ba)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===za)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===ka)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===Ga)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===Ha)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===Va||i===Wa||i===Xa)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(i===Va)return a===oe?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===Wa)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===Xa)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===Ya||i===qa||i===Ys||i===Za)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(i===Ya)return r.COMPRESSED_RED_RGTC1_EXT;if(i===qa)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===Ys)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===Za)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===An?n.UNSIGNED_INT_24_8:n[i]!==void 0?n[i]:null}return{convert:e}}function tg(n,t){function e(m,f){m.matrixAutoUpdate===!0&&m.updateMatrix(),f.value.copy(m.matrix)}function i(m,f){f.color.getRGB(m.fogColor.value,Tl(n)),f.isFog?(m.fogNear.value=f.near,m.fogFar.value=f.far):f.isFogExp2&&(m.fogDensity.value=f.density)}function s(m,f,v,b,y){f.isNodeMaterial?f.uniformsNeedUpdate=!1:f.isMeshBasicMaterial?r(m,f):f.isMeshLambertMaterial?(r(m,f),f.envMap&&(m.envMapIntensity.value=f.envMapIntensity)):f.isMeshToonMaterial?(r(m,f),u(m,f)):f.isMeshPhongMaterial?(r(m,f),h(m,f),f.envMap&&(m.envMapIntensity.value=f.envMapIntensity)):f.isMeshStandardMaterial?(r(m,f),d(m,f),f.isMeshPhysicalMaterial&&p(m,f,y)):f.isMeshMatcapMaterial?(r(m,f),g(m,f)):f.isMeshDepthMaterial?r(m,f):f.isMeshDistanceMaterial?(r(m,f),x(m,f)):f.isMeshNormalMaterial?r(m,f):f.isLineBasicMaterial?(a(m,f),f.isLineDashedMaterial&&o(m,f)):f.isPointsMaterial?l(m,f,v,b):f.isSpriteMaterial?c(m,f):f.isShadowMaterial?(m.color.value.copy(f.color),m.opacity.value=f.opacity):f.isShaderMaterial&&(f.uniformsNeedUpdate=!1)}function r(m,f){m.opacity.value=f.opacity,f.color&&m.diffuse.value.copy(f.color),f.emissive&&m.emissive.value.copy(f.emissive).multiplyScalar(f.emissiveIntensity),f.map&&(m.map.value=f.map,e(f.map,m.mapTransform)),f.alphaMap&&(m.alphaMap.value=f.alphaMap,e(f.alphaMap,m.alphaMapTransform)),f.bumpMap&&(m.bumpMap.value=f.bumpMap,e(f.bumpMap,m.bumpMapTransform),m.bumpScale.value=f.bumpScale,f.side===Be&&(m.bumpScale.value*=-1)),f.normalMap&&(m.normalMap.value=f.normalMap,e(f.normalMap,m.normalMapTransform),m.normalScale.value.copy(f.normalScale),f.side===Be&&m.normalScale.value.negate()),f.displacementMap&&(m.displacementMap.value=f.displacementMap,e(f.displacementMap,m.displacementMapTransform),m.displacementScale.value=f.displacementScale,m.displacementBias.value=f.displacementBias),f.emissiveMap&&(m.emissiveMap.value=f.emissiveMap,e(f.emissiveMap,m.emissiveMapTransform)),f.specularMap&&(m.specularMap.value=f.specularMap,e(f.specularMap,m.specularMapTransform)),f.alphaTest>0&&(m.alphaTest.value=f.alphaTest);let v=t.get(f),b=v.envMap,y=v.envMapRotation;b&&(m.envMap.value=b,m.envMapRotation.value.setFromMatrix4(j0.makeRotationFromEuler(y)).transpose(),b.isCubeTexture&&b.isRenderTargetTexture===!1&&m.envMapRotation.value.premultiply(tu),m.reflectivity.value=f.reflectivity,m.ior.value=f.ior,m.refractionRatio.value=f.refractionRatio),f.lightMap&&(m.lightMap.value=f.lightMap,m.lightMapIntensity.value=f.lightMapIntensity,e(f.lightMap,m.lightMapTransform)),f.aoMap&&(m.aoMap.value=f.aoMap,m.aoMapIntensity.value=f.aoMapIntensity,e(f.aoMap,m.aoMapTransform))}function a(m,f){m.diffuse.value.copy(f.color),m.opacity.value=f.opacity,f.map&&(m.map.value=f.map,e(f.map,m.mapTransform))}function o(m,f){m.dashSize.value=f.dashSize,m.totalSize.value=f.dashSize+f.gapSize,m.scale.value=f.scale}function l(m,f,v,b){m.diffuse.value.copy(f.color),m.opacity.value=f.opacity,m.size.value=f.size*v,m.scale.value=b*.5,f.map&&(m.map.value=f.map,e(f.map,m.uvTransform)),f.alphaMap&&(m.alphaMap.value=f.alphaMap,e(f.alphaMap,m.alphaMapTransform)),f.alphaTest>0&&(m.alphaTest.value=f.alphaTest)}function c(m,f){m.diffuse.value.copy(f.color),m.opacity.value=f.opacity,m.rotation.value=f.rotation,f.map&&(m.map.value=f.map,e(f.map,m.mapTransform)),f.alphaMap&&(m.alphaMap.value=f.alphaMap,e(f.alphaMap,m.alphaMapTransform)),f.alphaTest>0&&(m.alphaTest.value=f.alphaTest)}function h(m,f){m.specular.value.copy(f.specular),m.shininess.value=Math.max(f.shininess,1e-4)}function u(m,f){f.gradientMap&&(m.gradientMap.value=f.gradientMap)}function d(m,f){m.metalness.value=f.metalness,f.metalnessMap&&(m.metalnessMap.value=f.metalnessMap,e(f.metalnessMap,m.metalnessMapTransform)),m.roughness.value=f.roughness,f.roughnessMap&&(m.roughnessMap.value=f.roughnessMap,e(f.roughnessMap,m.roughnessMapTransform)),f.envMap&&(m.envMapIntensity.value=f.envMapIntensity)}function p(m,f,v){m.ior.value=f.ior,f.diffuseRoughness>0&&(m.diffuseRoughness.value=f.diffuseRoughness,f.diffuseRoughnessMap&&(m.diffuseRoughnessMap.value=f.diffuseRoughnessMap,e(f.diffuseRoughnessMap,m.diffuseRoughnessMapTransform))),f.sheen>0&&(m.sheenColor.value.copy(f.sheenColor).multiplyScalar(f.sheen),m.sheenRoughness.value=f.sheenRoughness,f.sheenColorMap&&(m.sheenColorMap.value=f.sheenColorMap,e(f.sheenColorMap,m.sheenColorMapTransform)),f.sheenRoughnessMap&&(m.sheenRoughnessMap.value=f.sheenRoughnessMap,e(f.sheenRoughnessMap,m.sheenRoughnessMapTransform))),f.clearcoat>0&&(m.clearcoat.value=f.clearcoat,m.clearcoatRoughness.value=f.clearcoatRoughness,f.clearcoatMap&&(m.clearcoatMap.value=f.clearcoatMap,e(f.clearcoatMap,m.clearcoatMapTransform)),f.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=f.clearcoatRoughnessMap,e(f.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),f.clearcoatNormalMap&&(m.clearcoatNormalMap.value=f.clearcoatNormalMap,e(f.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(f.clearcoatNormalScale),f.side===Be&&m.clearcoatNormalScale.value.negate())),f.dispersion>0&&(m.dispersion.value=f.dispersion),f.retroreflectivity>0&&(m.retroreflectivity.value=f.retroreflectivity),f.iridescence>0&&(m.iridescence.value=f.iridescence,m.iridescenceIOR.value=f.iridescenceIOR,m.iridescenceThicknessMinimum.value=f.iridescenceThicknessMinimum,m.iridescenceThicknessMaximum.value=f.iridescenceThicknessMaximum,f.iridescenceMap&&(m.iridescenceMap.value=f.iridescenceMap,e(f.iridescenceMap,m.iridescenceMapTransform)),f.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=f.iridescenceThicknessMap,e(f.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),f.transmission>0&&(m.transmission.value=f.transmission,m.transmissionSamplerMap.value=v.texture,m.transmissionSamplerSize.value.set(v.width,v.height),f.transmissionMap&&(m.transmissionMap.value=f.transmissionMap,e(f.transmissionMap,m.transmissionMapTransform)),m.thickness.value=f.thickness,f.thicknessMap&&(m.thicknessMap.value=f.thicknessMap,e(f.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=f.attenuationDistance,m.attenuationColor.value.copy(f.attenuationColor)),f.anisotropy>0&&(m.anisotropyVector.value.set(f.anisotropy*Math.cos(f.anisotropyRotation),f.anisotropy*Math.sin(f.anisotropyRotation)),f.anisotropyMap&&(m.anisotropyMap.value=f.anisotropyMap,e(f.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=f.specularIntensity,m.specularColor.value.copy(f.specularColor),f.specularColorMap&&(m.specularColorMap.value=f.specularColorMap,e(f.specularColorMap,m.specularColorMapTransform)),f.specularIntensityMap&&(m.specularIntensityMap.value=f.specularIntensityMap,e(f.specularIntensityMap,m.specularIntensityMapTransform))}function g(m,f){f.matcap&&(m.matcap.value=f.matcap)}function x(m,f){let v=t.get(f).light;m.referencePosition.value.setFromMatrixPosition(v.matrixWorld),m.nearDistance.value=v.shadow.camera.near,m.farDistance.value=v.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:s}}function eg(n,t,e,i){let s={},r={};function a(v,b){let y=b.program;i.uniformBlockBinding(v,y,s[v.id])}function o(v,b){let y=s[v.id];y===void 0&&(g(v),y=l(v),s[v.id]=y,v.addEventListener("dispose",m));let A=b.program;i.updateUBOMapping(v,A);let M=t.render.frame;r[v.id]!==M&&(c(v),r[v.id]=M)}function l(v){let b=n.createBuffer(),y=v.__size,A=v.usage;return n.bindBuffer(n.UNIFORM_BUFFER,b),n.bufferData(n.UNIFORM_BUFFER,y,A),n.bindBuffer(n.UNIFORM_BUFFER,null),b}function c(v){let b=s[v.id],y=v.uniforms,A=v.__cache;n.bindBuffer(n.UNIFORM_BUFFER,b);for(let M=0,_=y.length;M<_;M++){let S=y[M];if(Array.isArray(S))for(let I=0,w=S.length;I<w;I++)h(S[I],M,I,A);else h(S,M,0,A)}n.bindBuffer(n.UNIFORM_BUFFER,null)}function h(v,b,y,A){if(d(v,b,y,A)===!0){let M=v.__offset,_=v.value;if(Array.isArray(_)){let S=0;for(let I=0;I<_.length;I++){let w=_[I],R=x(w,!0);u(w,v.__data,S),S+=R.storage/Float32Array.BYTES_PER_ELEMENT}}else u(_,v.__data,0);n.bufferSubData(n.UNIFORM_BUFFER,M,v.__data)}}function u(v,b,y){typeof v=="number"||typeof v=="boolean"?b[y]=v:v.isMatrix3?(b[y]=v.elements[0],b[y+1]=v.elements[1],b[y+2]=v.elements[2],b[y+3]=0,b[y+4]=v.elements[3],b[y+5]=v.elements[4],b[y+6]=v.elements[5],b[y+7]=0,b[y+8]=v.elements[6],b[y+9]=v.elements[7],b[y+10]=v.elements[8],b[y+11]=0):ArrayBuffer.isView(v)?b.set(v.subarray(0,b.length-y),y):v.toArray(b,y)}function d(v,b,y,A){let M=v.value,_=b+"_"+y;if(Array.isArray(M)){A[_]===void 0&&(A[_]=[]);let S=A[_],I=!1;for(let w=0;w<M.length;w++)p(M[w],S,w)===!0&&(I=!0);return I}return p(M,A,_)}function p(v,b,y){if(b[y]===void 0)return typeof v=="number"||typeof v=="boolean"?b[y]=v:ArrayBuffer.isView(v)?b[y]=v.slice():b[y]=v.clone(),!0;{let A=b[y];if(typeof v=="number"||typeof v=="boolean"){if(A!==v)return b[y]=v,!0}else{if(ArrayBuffer.isView(v))return!0;if(A.equals(v)===!1)return A.copy(v),!0}}return!1}function g(v){let b=v.uniforms,y=0,A=16;for(let _=0,S=b.length;_<S;_++){let I=Array.isArray(b[_])?b[_]:[b[_]];for(let w=0,R=I.length;w<R;w++){let P=I[w],C=Array.isArray(P.value)?P.value:[P.value],D=Array.isArray(b[_])||Array.isArray(P.value),N=y;for(let z=0,X=C.length;z<X;z++){let G=C[z],Y=x(G,D),et=y%A,ot=et%Y.boundary,It=et+ot;y+=ot,It!==0&&A-It<Y.storage&&(y+=A-It),z===0&&(N=y),y+=Y.storage}let k=P.type==="int"?Int32Array:P.type==="uint"?Uint32Array:Float32Array;P.__data=new k((y-N)/Float32Array.BYTES_PER_ELEMENT),P.__offset=N}}let M=y%A;return M>0&&(y+=A-M),v.__size=y,v.__cache={},this}function x(v,b){let y={boundary:0,storage:0};return typeof v=="number"||typeof v=="boolean"?(y.boundary=4,y.storage=4):v.isVector2?(y.boundary=8,y.storage=8):v.isVector3||v.isColor?(y.boundary=16,y.storage=12):v.isVector4?(y.boundary=16,y.storage=16):v.isMatrix3?(y.boundary=16,y.storage=48):v.isMatrix4?(y.boundary=16,y.storage=64):v.isTexture?Ot("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(v)?(y.boundary=16,y.storage=v.byteLength):Ot("WebGLRenderer: Unsupported uniform value type.",v),b===!0&&(y.boundary=16,y.storage=Math.ceil(y.storage/16)*16),y}function m(v){let b=v.target;b.removeEventListener("dispose",m),n.deleteBuffer(s[b.id]),delete s[b.id],delete r[b.id]}function f(){for(let v in s)n.deleteBuffer(s[v]);s={},r={}}return{bind:a,update:o,dispose:f}}function ng(){return Di===null&&(Di=new Es(ig,16,16,cn,yi),Di.name="DFG_LUT",Di.minFilter=Ke,Di.magFilter=Ke,Di.wrapS=Ti,Di.wrapT=Ti,Di.generateMipmaps=!1,Di.needsUpdate=!0),Di}var gd,_d,xd,vd,yd,Md,Sd,bd,Ed,Td,Ad,wd,Rd,Cd,Id,Ld,Pd,Dd,Nd,Ud,Fd,Od,Bd,zd,kd,Gd,Hd,Vd,Wd,Xd,Yd,qd,Zd,Jd,$d,Kd,Qd,jd,tf,ef,nf,sf,rf,af,of,lf,cf,hf,uf,df,ff,pf,mf,gf,_f,xf,vf,yf,Mf,Sf,bf,Ef,Tf,Af,wf,Rf,Cf,If,Lf,Pf,Df,Nf,Uf,Ff,Of,Bf,zf,kf,Gf,Hf,Vf,Wf,Xf,Yf,qf,Zf,Jf,$f,Kf,Qf,jf,tp,ep,ip,np,sp,rp,ap,op,lp,cp,hp,up,dp,fp,pp,mp,gp,_p,xp,vp,yp,Mp,Sp,bp,Ep,Tp,Ap,wp,Rp,Cp,Ip,Lp,Pp,Dp,Np,Up,Fp,Op,Bp,zp,kp,Gp,Hp,Vp,Wp,Xp,Yp,qp,Zp,Jp,Yt,$s,ja,$p,Th,Kp,Ol,yt,Ni,Ka,jp,Xh,Ah,rm,am,Yh,qh,om,lm,cm,ss,ym,Zh,Jh,$h,Kh,Qh,jh,wh,Rh,Ch,Ih,Lh,Bl,zl,kl,Ul,ns,c0,h0,Nh,p0,Qa,y0,S0,E0,A0,R0,L0,Hl,Vl,z0,V0,W0,X0,Y0,Vh,Zs,Fl,K0,Q0,Wl,Xl,j0,tu,ig,Di,eo,so=He(()=>{Nl();Nl();gd=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,_d=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,xd=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,vd=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,yd=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Md=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Sd=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	#if defined( STANDARD )
		reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );
	#else
		reflectedLight.indirectDiffuse *= ambientOcclusion;
	#endif
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		float specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
		reflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );
	#endif
#endif`,bd=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Ed=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,Td=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Ad=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,wd=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Rd=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Cd=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Id=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,Ld=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Pd=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Dd=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,Nd=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Ud=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,Fd=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,Od=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,Bd=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,zd=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,kd=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,Gd=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,Hd=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,Vd=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,Wd=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Xd="gl_FragColor = linearToOutputTexel( gl_FragColor );",Yd=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,qd=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,Zd=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,Jd=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,$d=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Kd=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,Qd=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,jd=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,tf=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,ef=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,nf=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( textureLod( gradientMap, coord, 0.0 ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,sf=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,rf=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,af=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,of=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
	vec3 getHemisphereLightRadiance( const in HemisphereLight hemiLight, const in vec3 radianceVec, const in float roughness ) {
		float alpha = pow2( roughness );
		float t = 2.0 * alpha / ( 1.0 + alpha );
		float dotRL = dot( radianceVec, hemiLight.direction );
		float pixelHalfWidth = 0.5 * length( vec2( dFdx( dotRL ), dFdy( dotRL ) ) );
		float lobeWidth2 = pow2( t ) * ( 1.0 - pow2( dotRL ) );
		float upper = sqrt( pow2( dotRL + pixelHalfWidth ) + lobeWidth2 );
		float lower = sqrt( pow2( dotRL - pixelHalfWidth ) + lobeWidth2 );
		float hemiSpecularWeight = saturate( dotRL / max( upper + lower, 2e-4 ) + 0.5 );
		return mix( hemiLight.groundColor, hemiLight.skyColor, hemiSpecularWeight ) * RECIPROCAL_PI;
	}
#endif
vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {
	vec3 radiance = getAmbientLightIrradiance( ambientLightColor ) * RECIPROCAL_PI;
	#if ( NUM_HEMI_LIGHTS > 0 )
		vec3 radianceVec = normalize( mix( lookupVec, lookupNormal, pow4( roughness ) ) );
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			radiance += getHemisphereLightRadiance( hemisphereLights[ i ], radianceVec, roughness );
		}
		#pragma unroll_loop_end
	#endif
	return radiance;
}
#include <lightprobes_pars_fragment>`,lf=`#ifdef USE_ANISOTROPY
	vec3 getAnisotropyBentNormal( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
		vec3 bentNormal = cross( bitangent, viewDir );
		bentNormal = normalize( cross( bentNormal, bitangent ) );
		return normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
	}
#endif
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				return getIBLRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					return getIBLRetroRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,cf=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,hf=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,uf=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,df=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,ff=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,pf=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = textureLod( dfgLUT, vec2( roughness, dotNV ), 0.0 ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = textureLod( ltc_1, uv, 0.0 );
		vec4 t2 = textureLod( ltc_2, uv, 0.0 );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = textureLod( ltc_1, uvClearcoat, 0.0 );
			vec4 t2Clearcoat = textureLod( ltc_2, uvClearcoat, 0.0 );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 indirectSpecular = radiance * ( singleScattering + multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}
vec3 computeMultiBounceOcclusion( const in float visibility, const in vec3 albedo ) {
	vec3 a = 2.0404 * albedo - 0.3324;
	vec3 b = - 4.7951 * albedo + 0.6417;
	vec3 c = 2.7552 * albedo + 0.6903;
	return max( vec3( visibility ), ( ( visibility * a + b ) * visibility + c ) * visibility );
}`,mf=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 radianceNormal = getAnisotropyBentNormal( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 radianceNormal = geometryNormal;
	#endif
	vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );
	#ifdef USE_RETROREFLECTION
		radiance = mix( radiance, getIndirectLightRadiance( geometryViewDir, radianceNormal, material.roughness ), saturate( material.retroreflectivity ) );
	#endif
	vec3 clearcoatRadiance = vec3( 0.0 );
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIndirectLightRadiance( reflect( - geometryViewDir, geometryClearcoatNormal ), geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,gf=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			irradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,_f=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,xf=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
uniform float probesIntensity[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5 * step( 1.5, probesResolution );
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ), 0.0 );
	vec4 s1 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s2 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s3 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s4 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s5 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s6 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,vf=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,yf=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Mf=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Sf=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,bf=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Ef=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Tf=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Af=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,wf=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Rf=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Cf=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,If=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Lf=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Pf=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Df=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Nf=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,Uf=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,Ff=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Of=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Bf=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,zf=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,kf=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Gf=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,Hf=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,Vf=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,Wf=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,Xf=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,Yf=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,qf=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,Zf=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,Jf=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,$f=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,Kf=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,Qf=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = textureLod( shadowMap, shadowCoord.xy, 0.0 ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureLod( shadowMap, bd3D, 0.0 ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,jf=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,tp=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,ep=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,ip=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,np=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,sp=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,rp=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,ap=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,op=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,lp=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,cp=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,hp=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,up=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,dp=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,fp=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,pp=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,mp=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,gp=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,_p=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,xp=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,vp=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
#ifndef ENVMAP_TYPE_PMREM
vec3 cubeDirection( int axis, float side, vec2 uv ) {
	vec3 d = vec3( 2.0 * uv - 1.0, side );
	return axis == 0 ? d.zxy : axis == 1 ? d.yzx : d;
}
vec4 sampleBlurred( vec3 direction ) {
	vec3 a = abs( direction );
	int axis = a.x > a.z && a.x > a.y ? 0 : a.z > a.y ? 2 : 1;
	vec3 d = direction / max( max( a.x, a.y ), a.z );
	float side = d[ axis ];
	vec2 uv = 0.5 * ( axis == 0 ? d.yz : axis == 1 ? d.zx : d.xy ) + 0.5;
	float size = float( textureSize( envMap, 0 ).x );
	vec2 p = uv * size - 0.5;
	vec2 i = floor( p );
	vec2 f = p - i;
	vec2 s1 = ( 1.0 + f * ( 3.0 + f * ( 3.0 - 2.0 * f ) ) ) / 6.0;
	vec2 s0 = 1.0 - s1;
	vec2 q = 1.0 - f;
	vec2 t0 = ( i + 0.5 - q * q * q / ( 6.0 * s0 ) ) / size;
	vec2 t1 = ( i + 1.5 + f * f * f / ( 6.0 * s1 ) ) / size;
	return mix(
		mix( textureCube( envMap, cubeDirection( axis, side, t0 ) ), textureCube( envMap, cubeDirection( axis, side, vec2( t1.x, t0.y ) ) ), s1.x ),
		mix( textureCube( envMap, cubeDirection( axis, side, vec2( t0.x, t1.y ) ) ), textureCube( envMap, cubeDirection( axis, side, t1 ) ), s1.x ),
		s1.y
	);
}
#endif
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec3 direction = backgroundRotation * vWorldDirection;
		vec4 texColor;
		if ( backgroundBlurriness > 0.0 ) {
			texColor = sampleBlurred( direction );
		} else {
			texColor = textureCube( envMap, direction );
		}
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,yp=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Mp=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Sp=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,bp=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Ep=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Tp=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,Ap=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,wp=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Rp=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Cp=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Ip=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Lp=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Pp=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Dp=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Np=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,Up=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Fp=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,Op=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,Bp=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,zp=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,kp=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,Gp=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Hp=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Vp=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Wp=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,Xp=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Yp=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,qp=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Zp=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Jp=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Yt={alphahash_fragment:gd,alphahash_pars_fragment:_d,alphamap_fragment:xd,alphamap_pars_fragment:vd,alphatest_fragment:yd,alphatest_pars_fragment:Md,aomap_fragment:Sd,aomap_pars_fragment:bd,batching_pars_vertex:Ed,batching_vertex:Td,begin_vertex:Ad,beginnormal_vertex:wd,bsdfs:Rd,iridescence_fragment:Cd,bumpmap_pars_fragment:Id,clipping_planes_fragment:Ld,clipping_planes_pars_fragment:Pd,clipping_planes_pars_vertex:Dd,clipping_planes_vertex:Nd,color_fragment:Ud,color_pars_fragment:Fd,color_pars_vertex:Od,color_vertex:Bd,common:zd,defaultnormal_vertex:kd,displacementmap_pars_vertex:Gd,displacementmap_vertex:Hd,emissivemap_fragment:Vd,emissivemap_pars_fragment:Wd,colorspace_fragment:Xd,colorspace_pars_fragment:Yd,envmap_fragment:qd,envmap_common_pars_fragment:Zd,envmap_pars_fragment:Jd,envmap_pars_vertex:$d,envmap_physical_pars_fragment:lf,envmap_vertex:Kd,fog_vertex:Qd,fog_pars_vertex:jd,fog_fragment:tf,fog_pars_fragment:ef,gradientmap_pars_fragment:nf,lightmap_pars_fragment:sf,lights_lambert_fragment:rf,lights_lambert_pars_fragment:af,lights_pars_begin:of,lights_toon_fragment:cf,lights_toon_pars_fragment:hf,lights_phong_fragment:uf,lights_phong_pars_fragment:df,lights_physical_fragment:ff,lights_physical_pars_fragment:pf,lights_fragment_begin:mf,lights_fragment_maps:gf,lights_fragment_end:_f,lightprobes_pars_fragment:xf,logdepthbuf_fragment:vf,logdepthbuf_pars_fragment:yf,logdepthbuf_pars_vertex:Mf,logdepthbuf_vertex:Sf,map_fragment:bf,map_pars_fragment:Ef,map_particle_fragment:Tf,map_particle_pars_fragment:Af,metalnessmap_fragment:wf,metalnessmap_pars_fragment:Rf,morphinstance_vertex:Cf,morphcolor_vertex:If,morphnormal_vertex:Lf,morphtarget_pars_vertex:Pf,morphtarget_vertex:Df,normal_fragment_begin:Nf,normal_fragment_maps:Uf,normal_pars_fragment:Ff,normal_pars_vertex:Of,normal_vertex:Bf,normalmap_pars_fragment:zf,clearcoat_normal_fragment_begin:kf,clearcoat_normal_fragment_maps:Gf,clearcoat_pars_fragment:Hf,iridescence_pars_fragment:Vf,opaque_fragment:Wf,packing:Xf,premultiplied_alpha_fragment:Yf,project_vertex:qf,dithering_fragment:Zf,dithering_pars_fragment:Jf,roughnessmap_fragment:$f,roughnessmap_pars_fragment:Kf,shadowmap_pars_fragment:Qf,shadowmap_pars_vertex:jf,shadowmap_vertex:tp,shadowmask_pars_fragment:ep,skinbase_vertex:ip,skinning_pars_vertex:np,skinning_vertex:sp,skinnormal_vertex:rp,specularmap_fragment:ap,specularmap_pars_fragment:op,tonemapping_fragment:lp,tonemapping_pars_fragment:cp,transmission_fragment:hp,transmission_pars_fragment:up,uv_pars_fragment:dp,uv_pars_vertex:fp,uv_vertex:pp,worldpos_vertex:mp,background_vert:gp,background_frag:_p,backgroundCube_vert:xp,backgroundCube_frag:vp,cube_vert:yp,cube_frag:Mp,depth_vert:Sp,depth_frag:bp,distance_vert:Ep,distance_frag:Tp,equirect_vert:Ap,equirect_frag:wp,linedashed_vert:Rp,linedashed_frag:Cp,meshbasic_vert:Ip,meshbasic_frag:Lp,meshlambert_vert:Pp,meshlambert_frag:Dp,meshmatcap_vert:Np,meshmatcap_frag:Up,meshnormal_vert:Fp,meshnormal_frag:Op,meshphong_vert:Bp,meshphong_frag:zp,meshphysical_vert:kp,meshphysical_frag:Gp,meshtoon_vert:Hp,meshtoon_frag:Vp,points_vert:Wp,points_frag:Xp,shadow_vert:Yp,shadow_frag:qp,sprite_vert:Zp,sprite_frag:Jp},$s=class extends si{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let i={width:t,height:t,depth:1},s=[i,i,i,i,i,i];this.texture=new As(s),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new Ce(5,5,5),r=new hi({name:"CubemapFromEquirect",uniforms:wn(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:Be,blending:bn});r.uniforms.tEquirect.value=e;let a=new Gt(s,r),o=e.minFilter;return e.minFilter===Tn&&(e.minFilter=Ke),new jn(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,i=!0,s=!0){let r=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,i,s);t.setRenderTarget(r)}},ja=class{constructor(t,e){this._renderer=t,this._name=e,this._cubeCamera=new jn(1,10,null),this._boxMesh=new Gt(new Ce(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(t,e){let i;return t.mapping===Xi||t.mapping===ln?(this._cubemapMaterial===null&&(this._cubemapMaterial=Eh(this._name)),i=this._cubemapMaterial,i.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=bh(this._name)),i=this._equirectMaterial),i.uniforms.envMap.value=t,this.render(e,0,i),e}render(t,e,i){let s=this._boxMesh,r=this._cubeCamera;s.material=i,r.renderTarget=t,r.activeMipmapLevel=e;let a=t.width>>e;t.viewport.set(0,0,a,a),r.update(this._renderer,s),t.viewport.set(0,0,t.width,t.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Eh(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=bh(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(t){this._boxMesh.material=t,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};$p=256,Th=256,Kp=512,Ol=class{constructor(t){this._cubeMapGenerator=new ja(t,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(t,e,i=null){let s=e*9-1,r=(s<0?Math.max(s+1,0):Math.pow(2,s))/64,a=Math.min(Math.max($a(6/r),16),$p),o=Math.min(2*a,Th),l=2/o,c=2/a,h=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);i!==null&&i.width!==a&&(i.dispose(),i=null),i===null&&(i=to(a,!1,!1),i.texture.minFilter=Ke);let u=this._getSourceTarget(t);this._blurMaterial===null&&(this._blurMaterial=Qp());let d=this._blurMaterial.uniforms;return d.envMap.value=u.texture,d.falloff.value=-.5/(h*h),d.level.value=Math.log2(u.width/o),d.sourceSize.value=o,d.radius.value=a>16?Math.ceil(4*h/l):0,this._cubeMapGenerator.render(i,0,this._blurMaterial),i}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(t){let e=t.image,s=t.mapping===Xi||t.mapping===ln?e[0].width||e[0].image.width:e.width/8,r=Math.min(Math.max($a(s),Th),Kp);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=to(r,!0,!1)),this._cubeMapGenerator.fromTexture(t,this._sourceTarget),this._sourceTarget}};yt={common:{diffuse:{value:new zt(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Bt},alphaMap:{value:null},alphaMapTransform:{value:new Bt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Bt}},envmap:{envMap:{value:null},envMapRotation:{value:new Bt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Bt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Bt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Bt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Bt},normalScale:{value:new kt(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Bt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Bt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Bt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Bt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new zt(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new zt(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Bt},alphaTest:{value:0},uvTransform:{value:new Bt}},sprite:{diffuse:{value:new zt(16777215)},opacity:{value:1},center:{value:new kt(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Bt},alphaMap:{value:null},alphaMapTransform:{value:new Bt},alphaTest:{value:0}}},Ni={basic:{uniforms:Ze([yt.common,yt.specularmap,yt.envmap,yt.aomap,yt.lightmap,yt.fog]),vertexShader:Yt.meshbasic_vert,fragmentShader:Yt.meshbasic_frag},lambert:{uniforms:Ze([yt.common,yt.specularmap,yt.envmap,yt.aomap,yt.lightmap,yt.emissivemap,yt.bumpmap,yt.normalmap,yt.displacementmap,yt.fog,yt.lights,{emissive:{value:new zt(0)},envMapIntensity:{value:1}}]),vertexShader:Yt.meshlambert_vert,fragmentShader:Yt.meshlambert_frag},phong:{uniforms:Ze([yt.common,yt.specularmap,yt.envmap,yt.aomap,yt.lightmap,yt.emissivemap,yt.bumpmap,yt.normalmap,yt.displacementmap,yt.fog,yt.lights,{emissive:{value:new zt(0)},specular:{value:new zt(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Yt.meshphong_vert,fragmentShader:Yt.meshphong_frag},standard:{uniforms:Ze([yt.common,yt.envmap,yt.aomap,yt.lightmap,yt.emissivemap,yt.bumpmap,yt.normalmap,yt.displacementmap,yt.roughnessmap,yt.metalnessmap,yt.fog,yt.lights,{emissive:{value:new zt(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Yt.meshphysical_vert,fragmentShader:Yt.meshphysical_frag},toon:{uniforms:Ze([yt.common,yt.aomap,yt.lightmap,yt.emissivemap,yt.bumpmap,yt.normalmap,yt.displacementmap,yt.gradientmap,yt.fog,yt.lights,{emissive:{value:new zt(0)}}]),vertexShader:Yt.meshtoon_vert,fragmentShader:Yt.meshtoon_frag},matcap:{uniforms:Ze([yt.common,yt.bumpmap,yt.normalmap,yt.displacementmap,yt.fog,{matcap:{value:null}}]),vertexShader:Yt.meshmatcap_vert,fragmentShader:Yt.meshmatcap_frag},points:{uniforms:Ze([yt.points,yt.fog]),vertexShader:Yt.points_vert,fragmentShader:Yt.points_frag},dashed:{uniforms:Ze([yt.common,yt.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Yt.linedashed_vert,fragmentShader:Yt.linedashed_frag},depth:{uniforms:Ze([yt.common,yt.displacementmap]),vertexShader:Yt.depth_vert,fragmentShader:Yt.depth_frag},normal:{uniforms:Ze([yt.common,yt.bumpmap,yt.normalmap,yt.displacementmap,{opacity:{value:1}}]),vertexShader:Yt.meshnormal_vert,fragmentShader:Yt.meshnormal_frag},sprite:{uniforms:Ze([yt.sprite,yt.fog]),vertexShader:Yt.sprite_vert,fragmentShader:Yt.sprite_frag},background:{uniforms:{uvTransform:{value:new Bt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Yt.background_vert,fragmentShader:Yt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Bt}},vertexShader:Yt.backgroundCube_vert,fragmentShader:Yt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Yt.cube_vert,fragmentShader:Yt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Yt.equirect_vert,fragmentShader:Yt.equirect_frag},distance:{uniforms:Ze([yt.common,yt.displacementmap,{referencePosition:{value:new O},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Yt.distance_vert,fragmentShader:Yt.distance_frag},shadow:{uniforms:Ze([yt.lights,yt.fog,{color:{value:new zt(0)},opacity:{value:1}}]),vertexShader:Yt.shadow_vert,fragmentShader:Yt.shadow_frag}};Ni.physical={uniforms:Ze([Ni.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Bt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Bt},clearcoatNormalScale:{value:new kt(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Bt},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Bt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Bt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Bt},sheen:{value:0},sheenColor:{value:new zt(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Bt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Bt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Bt},transmissionSamplerSize:{value:new kt},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Bt},attenuationDistance:{value:0},attenuationColor:{value:new zt(0)},specularColor:{value:new zt(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Bt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Bt},anisotropyVector:{value:new kt},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Bt}}]),vertexShader:Yt.meshphysical_vert,fragmentShader:Yt.meshphysical_frag};Ka={r:0,b:0,g:0},jp=new le,Xh=new Bt;Xh.set(-1,0,0,0,1,0,0,0,1);Ah=256,rm=3,am=20,Yh=256,qh=16,om=3,lm=new O,cm=new zt,ss=class n{constructor(t){this._renderer=t,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new ja(t,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(t,e=0,i=.1,s=100,r={}){let{size:a=256,position:o=lm}=r,l=this._renderer;this._setSize(a);let c=this._allocateTarget(),h=this._getSourceTarget(!0);e>0&&(h.texture.mipmapsAutoUpdate=!1);let u=l.autoClear,d=l.autoClearColor,p=l.autoClearDepth,g=l.autoClearStencil,x=t.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,x===null&&(t.background=l.getClearColor(cm));let m=new jn(i,s,h);return m.position.copy(o),m.update(l,t),l.autoClear=u,l.autoClearColor=d,l.autoClearDepth=p,l.autoClearStencil=g,t.background=x,e>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,e)),this._applyPMREM(c),c}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(t,e){return e>0?1-Math.sqrt(1-t/e):0}_setSize(t){this._cubeSize=Math.max(Ah,$a(t))}_fromTexture(t,e){t.mapping===Xi||t.mapping===ln?this._setSize(t.image.length===0?Ah:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4);let i=e||this._allocateTarget();return this._cubeMapGenerator.fromTexture(t,this._getSourceTarget()),this._applyPMREM(i),i}_allocateTarget(){let t=this._cubeSize,e=to(t,!1,!1),i=Math.log2(t)-rm;for(let s=0;s<=i;s++)e.texture.mipmaps.push({width:t>>s,height:t>>s});return e.texture.name="PMREM",e.texture.isPMREMTexture=!0,e}_getSourceTarget(t=!1){let e=this._cubeSize,i=this._sourceTarget;return(i===null||i.width!==e||t&&i.depthBuffer===!1)&&(i!==null&&i.dispose(),this._sourceTarget=to(e,!0,t)),this._sourceTarget}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=hm(),this._integrationMaterial=um());let e=this._cubeSize,i=t.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(e/qh);for(let a=0;a<=i;a++){let o=n.lodToRoughness(a,i);if(a>i-om)r.roughness.value=o,this._cubeMapGenerator.render(t,a,this._integrationMaterial);else{let l=o>0?Math.log2(e)+.5*Math.log2(6/(Yh*Math.pow(o,4)))+.5:0;s.roughness.value=o,s.lodBias.value=l,this._cubeMapGenerator.render(t,a,this._ggxMaterial)}}}_blur(t,e){this._blurMaterial===null&&(this._blurMaterial=dm());let i=this._blurMaterial,s=i.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(e,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._cubeMapGenerator.render(t,0,i),s.envMap.value=t.texture,this._cubeMapGenerator.render(r,0,i)}};ym={[rl]:"LINEAR_TONE_MAPPING",[al]:"REINHARD_TONE_MAPPING",[ol]:"CINEON_TONE_MAPPING",[Bs]:"ACES_FILMIC_TONE_MAPPING",[cl]:"AGX_TONE_MAPPING",[hl]:"NEUTRAL_TONE_MAPPING",[ll]:"CUSTOM_TONE_MAPPING"};Zh=new Qe,Jh=new Vi(1,1),$h=new ws(1),Kh=new xs,Qh=new Wr,jh=new As,wh=[],Rh=[],Ch=new Float32Array(16),Ih=new Float32Array(9),Lh=new Float32Array(4);Bl=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.setValue=Gm(e.type)}},zl=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=o0(e.type)}},kl=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,i){let s=this.seq;for(let r=0,a=s.length;r!==a;++r){let o=s[r];o.setValue(t,e[o.id],i)}}},Ul=/(\w+)(\])?(\[|\.)?/g;ns=class{constructor(t,e){this.seq=[],this.map={};let i=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let a=0;a<i;++a){let o=t.getActiveUniform(e,a),l=t.getUniformLocation(e,o.name);l0(o,l,this)}let s=[],r=[];for(let a of this.seq)a.type===t.SAMPLER_2D_SHADOW||a.type===t.SAMPLER_CUBE_SHADOW||a.type===t.SAMPLER_2D_ARRAY_SHADOW?s.push(a):r.push(a);s.length>0&&(this.seq=s.concat(r))}setValue(t,e,i,s){let r=this.map[e];r!==void 0&&r.setValue(t,i,s)}setOptional(t,e,i){let s=e[i];s!==void 0&&this.setValue(t,i,s)}static upload(t,e,i,s){for(let r=0,a=e.length;r!==a;++r){let o=e[r],l=i[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,s)}}static seqWithValue(t,e){let i=[];for(let s=0,r=t.length;s!==r;++s){let a=t[s];a.id in e&&i.push(a)}return i}};c0=37297,h0=0;Nh=new Bt;p0={[rl]:"Linear",[al]:"Reinhard",[ol]:"Cineon",[Bs]:"ACESFilmic",[cl]:"AgX",[hl]:"Neutral",[ll]:"Custom"};Qa=new O;y0=/^[ \t]*#include +<([\w\d./]+)>/gm;S0=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;E0={[Os]:"SHADOWMAP_TYPE_PCF",[ts]:"SHADOWMAP_TYPE_VSM"};A0={[ln]:"ENVMAP_MODE_REFRACTION"};R0={[sl]:"ENVMAP_BLENDING_MULTIPLY",[nh]:"ENVMAP_BLENDING_MIX",[sh]:"ENVMAP_BLENDING_ADD"};L0=0,Hl=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,i){let s=this._getShaderCacheForMaterial(t);return s.has(e)===!1&&(s.add(e),e.usedTimes++),s.has(i)===!1&&(s.add(i),i.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let i of e)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,i=e.get(t);return i===void 0&&(i=new Set,e.set(t,i)),i}_getShaderStage(t){let e=this.shaderCache,i=e.get(t);return i===void 0&&(i=new Vl(t),e.set(t,i)),i}},Vl=class{constructor(t){this.id=L0++,this.code=t,this.usedTimes=0}};z0=0;V0=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,W0=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution, 0.0 ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution, 0.0 ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,X0=[new O(1,0,0),new O(-1,0,0),new O(0,1,0),new O(0,-1,0),new O(0,0,1),new O(0,0,-1)],Y0=[new O(0,-1,0),new O(0,-1,0),new O(0,0,1),new O(0,0,-1),new O(0,-1,0),new O(0,-1,0)],Vh=new le,Zs=new O,Fl=new O;K0=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,Q0=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,Wl=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let i=new Rs(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=i}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,i=new hi({vertexShader:K0,fragmentShader:Q0,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new Gt(new Wi(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Xl=class extends Ri{constructor(t,e){super();let i=this,s=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,u=null,d=null,p=null,g=null,x=typeof XRWebGLBinding<"u",m=new Wl,f={},v=e.getContextAttributes(),b=null,y=null,A=[],M=[],_=new kt,S=null,I=null,w=new $e;w.viewport=new pe;let R=new $e;R.viewport=new pe;let P=[w,R],C=new la,D=null,N=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(Z){let st=A[Z];return st===void 0&&(st=new Jn,A[Z]=st),st.getTargetRaySpace()},this.getControllerGrip=function(Z){let st=A[Z];return st===void 0&&(st=new Jn,A[Z]=st),st.getGripSpace()},this.getHand=function(Z){let st=A[Z];return st===void 0&&(st=new Jn,A[Z]=st),st.getHandSpace()};function k(Z){let st=M.indexOf(Z.inputSource);if(st===-1)return;let ht=A[st];ht!==void 0&&(ht.update(Z.inputSource,Z.frame,c||a),ht.dispatchEvent({type:Z.type,data:Z.inputSource}))}function z(){s.removeEventListener("select",k),s.removeEventListener("selectstart",k),s.removeEventListener("selectend",k),s.removeEventListener("squeeze",k),s.removeEventListener("squeezestart",k),s.removeEventListener("squeezeend",k),s.removeEventListener("end",z),s.removeEventListener("inputsourceschange",X);for(let Z=0;Z<A.length;Z++){let st=M[Z];st!==null&&(M[Z]=null,A[Z].disconnect(st))}D=null,N=null,m.reset();for(let Z in f)delete f[Z];if(t.setRenderTarget(b),p=null,d=null,u=null,s=null,y=null,It.stop(),i.isPresenting=!1,t.setPixelRatio(S),t.setSize(_.width,_.height,!1),I!==null){let Z=I.camera;Z.fov=I.fov,Z.zoom=I.zoom,Z.updateProjectionMatrix(),I=null}i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(Z){r=Z,i.isPresenting===!0&&Ot("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(Z){o=Z,i.isPresenting===!0&&Ot("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(Z){c=Z},this.getBaseLayer=function(){return d!==null?d:p},this.getBinding=function(){return u===null&&x&&(u=new XRWebGLBinding(s,e)),u},this.getFrame=function(){return g},this.getSession=function(){return s},this.setSession=async function(Z){if(s=Z,s!==null){if(b=t.getRenderTarget(),s.addEventListener("select",k),s.addEventListener("selectstart",k),s.addEventListener("selectend",k),s.addEventListener("squeeze",k),s.addEventListener("squeezestart",k),s.addEventListener("squeezeend",k),s.addEventListener("end",z),s.addEventListener("inputsourceschange",X),v.xrCompatible!==!0&&await e.makeXRCompatible(),S=t.getPixelRatio(),t.getSize(_),x&&"createProjectionLayer"in XRWebGLBinding.prototype){let ht=null,ft=null,at=null;v.depth&&(at=v.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,ht=v.stencil?Pi:wi,ft=v.stencil?An:vi);let St={colorFormat:e.RGBA8,depthFormat:at,scaleFactor:r};u=this.getBinding(),d=u.createProjectionLayer(St),s.updateRenderState({layers:[d]}),t.setPixelRatio(1),t.setSize(d.textureWidth,d.textureHeight,!1),y=new si(d.textureWidth,d.textureHeight,{format:Mi,type:je,depthTexture:new Vi(d.textureWidth,d.textureHeight,ft,void 0,void 0,void 0,void 0,void 0,void 0,ht),stencilBuffer:v.stencil,colorSpace:t.outputColorSpace,samples:v.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let ht={antialias:v.antialias,alpha:!0,depth:v.depth,stencil:v.stencil,framebufferScaleFactor:r};p=new XRWebGLLayer(s,e,ht),s.updateRenderState({baseLayer:p}),t.setPixelRatio(1),t.setSize(p.framebufferWidth,p.framebufferHeight,!1),y=new si(p.framebufferWidth,p.framebufferHeight,{format:Mi,type:je,colorSpace:t.outputColorSpace,stencilBuffer:v.stencil,resolveDepthBuffer:p.ignoreDepthValues===!1,resolveStencilBuffer:p.ignoreDepthValues===!1,storeMultisampledDepthBuffer:p.ignoreDepthValues===!1,storeMultisampledStencilBuffer:p.ignoreDepthValues===!1})}y.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await s.requestReferenceSpace(o),It.setContext(s),It.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};function X(Z){for(let st=0;st<Z.removed.length;st++){let ht=Z.removed[st],ft=M.indexOf(ht);ft>=0&&(M[ft]=null,A[ft].disconnect(ht))}for(let st=0;st<Z.added.length;st++){let ht=Z.added[st],ft=M.indexOf(ht);if(ft===-1){for(let St=0;St<A.length;St++)if(St>=M.length){M.push(ht),ft=St;break}else if(M[St]===null){M[St]=ht,ft=St;break}if(ft===-1)break}let at=A[ft];at&&at.connect(ht)}}function G(Z,st){st===null?Z.matrixWorld.copy(Z.matrix):Z.matrixWorld.multiplyMatrices(st.matrixWorld,Z.matrix),Z.matrixWorldInverse.copy(Z.matrixWorld).invert()}this.updateCamera=function(Z){if(s===null)return;let st=Z.near,ht=Z.far;m.texture!==null&&(m.depthNear>0&&(st=m.depthNear),m.depthFar>0&&(ht=m.depthFar)),C.near=R.near=w.near=st,C.far=R.far=w.far=ht,(D!==C.near||N!==C.far)&&(s.updateRenderState({depthNear:C.near,depthFar:C.far}),D=C.near,N=C.far),C.layers.mask=Z.layers.mask|6,w.layers.mask=C.layers.mask&-5,R.layers.mask=C.layers.mask&-3;let ft=Z.parent,at=C.cameras;G(C,ft);for(let St=0;St<at.length;St++)G(at[St],ft);C.projectionMatrix.copy(w.projectionMatrix),C.projectionMatrixInverse.copy(w.projectionMatrixInverse),I===null&&Z.isPerspectiveCamera&&(I={camera:Z,fov:Z.fov,zoom:Z.zoom}),Y(Z,C,ft)};function Y(Z,st,ht){ht===null?Z.matrix.copy(st.matrixWorld):(Z.matrix.copy(ht.matrixWorld),Z.matrix.invert(),Z.matrix.multiply(st.matrixWorld)),Z.matrix.decompose(Z.position,Z.quaternion,Z.scale),Z.updateMatrixWorld(!0),Z.projectionMatrix.copy(st.projectionMatrix),Z.projectionMatrixInverse.copy(st.projectionMatrixInverse),Z.isPerspectiveCamera&&(Z.fov=Gr*2*Math.atan(1/Z.projectionMatrix.elements[5]),Z.zoom=1)}this.getCamera=function(){return C},this.getFoveation=function(){if(!(d===null&&p===null))return l},this.setFoveation=function(Z){l=Z,d!==null&&(d.fixedFoveation=Z),p!==null&&p.fixedFoveation!==void 0&&(p.fixedFoveation=Z)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(C)},this.getCameraTexture=function(Z){return f[Z]};let et=null;function ot(Z,st){if(h=st.getViewerPose(c||a),g=st,h!==null){let ht=h.views;p!==null&&(t.setRenderTargetFramebuffer(y,p.framebuffer),t.setRenderTarget(y));let ft=!1;ht.length!==C.cameras.length&&(C.cameras.length=0,ft=!0);for(let wt=0;wt<ht.length;wt++){let jt=ht[wt],re=null;if(p!==null)re=p.getViewport(jt);else{let be=u.getViewSubImage(d,jt);re=be.viewport,wt===0&&(t.setRenderTargetTextures(y,be.colorTexture,be.depthStencilTexture),t.setRenderTarget(y))}let Ht=P[wt];Ht===void 0&&(Ht=new $e,Ht.layers.enable(wt),Ht.viewport=new pe,P[wt]=Ht),Ht.matrix.fromArray(jt.transform.matrix),Ht.matrix.decompose(Ht.position,Ht.quaternion,Ht.scale),Ht.projectionMatrix.fromArray(jt.projectionMatrix),Ht.projectionMatrixInverse.copy(Ht.projectionMatrix).invert(),Ht.viewport.set(re.x,re.y,re.width,re.height),wt===0&&(C.matrix.copy(Ht.matrix),C.matrix.decompose(C.position,C.quaternion,C.scale)),ft===!0&&C.cameras.push(Ht)}let at=s.enabledFeatures;if(at&&at.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&x){u=i.getBinding();let wt=u.getDepthInformation(ht[0]);wt&&wt.isValid&&wt.texture&&m.init(wt,s.renderState)}if(at&&at.includes("camera-access")&&x){t.state.unbindTexture(),u=i.getBinding();for(let wt=0;wt<ht.length;wt++){let jt=ht[wt].camera;if(jt){let re=f[jt];re||(re=new Rs,f[jt]=re);let Ht=u.getCameraImage(jt);re.sourceTexture=Ht}}}}for(let ht=0;ht<A.length;ht++){let ft=M[ht],at=A[ht];ft!==null&&at!==void 0&&at.update(ft,st,c||a)}et&&et(Z,st),st.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:st}),g=null}let It=new Wh;It.setAnimationLoop(ot),this.setAnimationLoop=function(Z){et=Z},this.dispose=function(){}}},j0=new le,tu=new Bt;tu.set(-1,0,0,0,1,0,0,0,1);ig=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Di=null;eo=class{constructor(t={}){let{canvas:e=mh(),context:i=null,depth:s=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:d=!1,outputBufferType:p=je}=t;this.isWebGLRenderer=!0;let g;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");g=i.getContextAttributes().alpha}else g=a;let x=p,m=new Set([xa,_a,ga]),f=new Set([je,vi,is,An,fa,pa]),v=new Uint32Array(4),b=new Int32Array(4),y={textures:[],min:[],max:[],resolution:[],intensity:[]},A=null,M=null,_=[],S=[],I=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Li,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let w=this,R=!1,P=null,C=null,D=null,N=null;this._outputColorSpace=Ye;let k=0,z=0,X=null,G=-1,Y=null,et=new pe,ot=new pe,It=null,Z=new zt(0),st=0,ht=e.width,ft=e.height,at=1,St=null,Jt=null,wt=new pe(0,0,ht,ft),jt=new pe(0,0,ht,ft),re=!1,Ht=new en,be=new Yr,ce=!1,Ne=!1,ae=new le,Pe=new O,de=new pe,Rt={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Wt=!1;function he(){return X===null?at:1}let B=i;function Me(T,F){return e.getContext(T,F)}let ee,qt,ct,xe,Pt,Ut,L,E,H,tt,Q,ut,pt,$,K,dt,bt,U,J,it,lt,_t,xt;try{let T={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"188"}`),e.addEventListener("webglcontextlost",Vt,!1),e.addEventListener("webglcontextrestored",Ct,!1),e.addEventListener("webglcontextcreationerror",vt,!1),B===null){let F="webgl2";if(B=Me(F,T),B===null)throw Me(F)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Dt()}catch(T){throw e.removeEventListener("webglcontextlost",Vt,!1),e.removeEventListener("webglcontextrestored",Ct,!1),e.removeEventListener("webglcontextcreationerror",vt,!1),Nt("WebGLRenderer: "+T.message),T}function Dt(){ee=new pm(B),ee.init(),lt=new $0(B,ee),qt=new nm(B,ee,t,lt),ct=new Z0(B,ee),qt.reversedDepthBuffer&&d&&ct.buffers.depth.setReversed(!0),C=B.createFramebuffer(),D=B.createFramebuffer(),N=B.createFramebuffer(),xe=new _m(B),Pt=new N0,Ut=new J0(B,ee,ct,Pt,qt,lt,xe),L=new fm(w),E=new md(B),_t=new em(B,E),H=new mm(B,E,xe,_t),tt=new vm(B,H,E,_t,xe),U=new xm(B,qt,Ut),K=new sm(Pt),Q=new D0(w,L,ee,qt,_t,K),ut=new tg(w,Pt),pt=new F0,$=new H0(ee),bt=new tm(w,L,ct,tt,g,l),dt=new q0(w,tt,qt),xt=new eg(B,xe,qt,ct),J=new im(B,ee,xe),it=new gm(B,ee,xe),xe.programs=Q.programs,w.capabilities=qt,w.extensions=ee,w.properties=Pt,w.renderLists=pt,w.shadowMap=dt,w.state=ct,w.info=xe}x!==je&&(I=new Mm(x,e.width,e.height,o,s,r));let nt=new Xl(w,B);this.xr=nt,this.getContext=function(){return B},this.getContextAttributes=function(){return B.getContextAttributes()},this.forceContextLoss=function(){let T=ee.get("WEBGL_lose_context");T&&T.loseContext()},this.forceContextRestore=function(){let T=ee.get("WEBGL_lose_context");T&&T.restoreContext()},this.getPixelRatio=function(){return at},this.setPixelRatio=function(T){T===void 0||T===at||(at=T,this.setSize(ht,ft,!1))},this.getSize=function(T){return T.set(ht,ft)},this.setSize=function(T,F,q=!0){if(nt.isPresenting){Ot("WebGLRenderer: Can't change size while VR device is presenting.");return}ht=T,ft=F,e.width=Math.floor(T*at),e.height=Math.floor(F*at),q===!0&&(e.style.width=T+"px",e.style.height=F+"px"),I!==null&&I.setSize(e.width,e.height),this.setViewport(0,0,T,F)},this.getDrawingBufferSize=function(T){return T.set(ht*at,ft*at).floor()},this.setDrawingBufferSize=function(T,F,q){ht=T,ft=F,at=q,e.width=Math.floor(T*q),e.height=Math.floor(F*q),I!==null&&I.setSize(e.width,e.height),this.setViewport(0,0,T,F)},this.setEffects=function(T){if(x===je){Nt("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(T){for(let F=0;F<T.length;F++)if(T[F].isOutputPass===!0){Ot("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}I.setEffects(T||[])},this.getCurrentViewport=function(T){return T.copy(et)},this.getViewport=function(T){return T.copy(wt)},this.setViewport=function(T,F,q,V){T.isVector4?wt.set(T.x,T.y,T.z,T.w):wt.set(T,F,q,V),ct.viewport(et.copy(wt).multiplyScalar(he()).round())},this.getScissor=function(T){return T.copy(jt)},this.setScissor=function(T,F,q,V){T.isVector4?jt.set(T.x,T.y,T.z,T.w):jt.set(T,F,q,V),ct.scissor(ot.copy(jt).multiplyScalar(he()).round())},this.getScissorTest=function(){return re},this.setScissorTest=function(T){ct.setScissorTest(re=T)},this.setOpaqueSort=function(T){St=T},this.setTransparentSort=function(T){Jt=T},this.getClearColor=function(T){return T.copy(bt.getClearColor())},this.setClearColor=function(){bt.setClearColor(...arguments)},this.getClearAlpha=function(){return bt.getClearAlpha()},this.setClearAlpha=function(){bt.setClearAlpha(...arguments)},this.clear=function(T=!0,F=!0,q=!0){let V=0;if(T){let W=!1;if(X!==null){let mt=X.texture.format;W=m.has(mt)}if(W){let mt=X.texture.type,Et=f.has(mt),gt=bt.getClearColor(),Mt=bt.getClearAlpha(),Lt=gt.r,Ft=gt.g,$t=gt.b;Et?(v[0]=Lt,v[1]=Ft,v[2]=$t,v[3]=Mt,B.clearBufferuiv(B.COLOR,0,v)):(b[0]=Lt,b[1]=Ft,b[2]=$t,b[3]=Mt,B.clearBufferiv(B.COLOR,0,b))}else V|=B.COLOR_BUFFER_BIT}F&&(V|=B.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),q&&(V|=B.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),V!==0&&B.clear(V)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(T){T.setRenderer(this),P=T},this.dispose=function(){e.removeEventListener("webglcontextlost",Vt,!1),e.removeEventListener("webglcontextrestored",Ct,!1),e.removeEventListener("webglcontextcreationerror",vt,!1),I!==null&&I.dispose(),bt.dispose(),pt.dispose(),$.dispose(),Ut.dispose(),Pt.dispose(),L.dispose(),tt.dispose(),H.dispose(),_t.dispose(),xt.dispose(),Q.dispose(),nt.dispose(),nt.removeEventListener("sessionstart",$l),nt.removeEventListener("sessionend",Kl),dn.stop()};function Vt(T){T.preventDefault(),bl("WebGLRenderer: Context Lost."),R=!0}function Ct(){bl("WebGLRenderer: Context Restored."),R=!1;let T=xe.autoReset,F=dt.enabled,q=dt.autoUpdate,V=dt.needsUpdate,W=dt.type;Dt(),xe.autoReset=T,dt.enabled=F,dt.autoUpdate=q,dt.needsUpdate=V,dt.type=W}function vt(T){Nt("WebGLRenderer: A WebGL context could not be created. Reason: ",T.statusMessage)}function Xt(T){let F=T.target;F.removeEventListener("dispose",Xt),Te(F)}function Te(T){ui(T),Pt.remove(T)}function ui(T){let F=Pt.get(T).programs;F!==void 0&&(F.forEach(function(q){Q.releaseProgram(q)}),(T.isShaderMaterial||T.isNodeMaterial)&&Q.releaseShaderCache(T))}this.renderBufferDirect=function(T,F,q,V,W,mt){F===null&&(F=Rt);let Et=W.isMesh&&W.matrixWorld.determinantAffine()<0,gt=yu(T,F,q,V,W);ct.setMaterial(V,Et);let Mt=q.index,Lt=1;if(V.wireframe===!0){if(Mt=H.getWireframeAttribute(q),Mt===void 0)return;Lt=2}let Ft=q.drawRange,$t=q.attributes.position,At=Ft.start*Lt,Zt=(Ft.start+Ft.count)*Lt;mt!==null&&(At=Math.max(At,mt.start*Lt),Zt=Math.min(Zt,(mt.start+mt.count)*Lt)),Mt!==null?(At=Math.max(At,0),Zt=Math.min(Zt,Mt.count)):$t!=null&&(At=Math.max(At,0),Zt=Math.min(Zt,$t.count));let Se=Zt-At;if(Se<0||Se===1/0)return;_t.setup(W,V,gt,q,Mt);let fe,ue=J;if(Mt!==null&&(fe=E.get(Mt),ue=it,ue.setIndex(fe)),W.isMesh)V.wireframe===!0?(ct.setLineWidth(V.wireframeLinewidth*he()),ue.setMode(B.LINES)):ue.setMode(B.TRIANGLES);else if(W.isLine){let ke=V.linewidth;ke===void 0&&(ke=1),ct.setLineWidth(ke*he()),W.isLineSegments?ue.setMode(B.LINES):W.isLineLoop?ue.setMode(B.LINE_LOOP):ue.setMode(B.LINE_STRIP)}else W.isPoints?ue.setMode(B.POINTS):W.isSprite&&ue.setMode(B.TRIANGLES);if(W.isBatchedMesh)if(ee.get("WEBGL_multi_draw"))ue.renderMultiDraw(W._multiDrawStarts,W._multiDrawCounts,W._multiDrawCount);else{let ke=W._multiDrawStarts,Tt=W._multiDrawCounts,Je=W._multiDrawCount,se=Mt?E.get(Mt).bytesPerElement:1,fn=Pt.get(V).currentProgram.getUniforms();for(let Ge=0;Ge<Je;Ge++)fn.setValue(B,"_gl_DrawID",Ge),ue.render(ke[Ge]/se,Tt[Ge])}else if(W.isInstancedMesh)ue.renderInstances(At,Se,W.count);else if(q.isInstancedBufferGeometry){let ke=q._maxInstanceCount!==void 0?q._maxInstanceCount:1/0,Tt=Math.min(q.instanceCount,ke);ue.renderInstances(At,Se,Tt)}else ue.render(At,Se)};function Jl(T,F,q,V){P!==null&&T.isNodeMaterial&&P.setObject(V,T),ce===!0&&K.setState(T,q,!1),T.transparent===!0&&T.side===ze&&T.forceSinglePass===!1?(T.side=Be,T.needsUpdate=!0,os(T,F,V),T.side=on,T.needsUpdate=!0,os(T,F,V),T.side=ze):os(T,F,V)}this.compile=function(T,F,q=null){q===null&&(q=T),P!==null&&P.renderStart(T,F,q),M=$.get(q),M.init(F),S.push(M),q.traverseVisible(function(W){W.isLight&&W.layers.test(F.layers)&&(M.pushLight(W),W.castShadow&&M.pushShadow(W))}),T!==q&&T.traverseVisible(function(W){W.isLight&&W.layers.test(F.layers)&&(M.pushLight(W),W.castShadow&&M.pushShadow(W))}),M.setupLights(),P!==null&&P.updateLights(M.state.lightsArray),Ne=this.localClippingEnabled,ce=K.init(this.clippingPlanes,Ne),ce===!0&&K.setGlobalState(this.clippingPlanes,F),P!==null&&dt.render(M.state.shadowsArray,q,F);let V=new Set;return T.traverse(function(W){if(!(W.isMesh||W.isPoints||W.isLine||W.isSprite))return;let mt=W.material;if(mt)if(Array.isArray(mt))for(let Et=0;Et<mt.length;Et++){let gt=mt[Et];Jl(gt,q,F,W),V.add(gt)}else Jl(mt,q,F,W),V.add(mt)}),M=S.pop(),P!==null&&P.renderEnd(),V},this.compileAsync=function(T,F,q=null){let V=this.compile(T,F,q);return new Promise(W=>{function mt(){if(V.forEach(function(Et){let Mt=Pt.get(Et).currentProgram;(Mt===void 0||Mt.isReady())&&V.delete(Et)}),V.size===0){W(T);return}setTimeout(mt,10)}ee.get("KHR_parallel_shader_compile")!==null?mt():setTimeout(mt,10)})};let mo=null;function xu(T){mo&&mo(T)}function $l(){dn.stop()}function Kl(){dn.start()}let dn=new Wh;dn.setAnimationLoop(xu),typeof self<"u"&&dn.setContext(self),this.setAnimationLoop=function(T){mo=T,nt.setAnimationLoop(T),T===null?dn.stop():dn.start()},nt.addEventListener("sessionstart",$l),nt.addEventListener("sessionend",Kl),this.render=function(T,F){if(F!==void 0&&F.isCamera!==!0){Nt("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(R===!0)return;P!==null&&P.renderStart(T,F);let q=nt.enabled===!0&&nt.isPresenting===!0,V=I!==null&&(X===null||q)&&I.begin(w,X);if(T.matrixWorldAutoUpdate===!0&&T.updateMatrixWorld(),F.parent===null&&F.matrixWorldAutoUpdate===!0&&F.updateMatrixWorld(),nt.enabled===!0&&nt.isPresenting===!0&&(I===null||I.isCompositing()===!1)&&(nt.cameraAutoUpdate===!0&&nt.updateCamera(F),F=nt.getCamera()),T.isScene===!0&&T.onBeforeRender(w,T,F,X),M=$.get(T,S.length),M.init(F),M.state.textureUnits=Ut.getTextureUnits(),S.push(M),ae.multiplyMatrices(F.projectionMatrix,F.matrixWorldInverse),F.isArrayCamera?be.setFromArrayCamera(F):Ht.setFromProjectionMatrix(ae,li,F.reversedDepth),Ne=this.localClippingEnabled,ce=K.init(this.clippingPlanes,Ne),A=pt.get(T,_.length),A.init(),_.push(A),this.info.render.frame++,nt.enabled===!0&&nt.isPresenting===!0){let Et=w.xr.getDepthSensingMesh();Et!==null&&go(Et,F,-1/0,w.sortObjects)}go(T,F,0,w.sortObjects),A.finish(),P!==null&&P.updateLights(M.state.lightsArray),w.sortObjects===!0&&A.sort(St,Jt),Wt=nt.enabled===!1||nt.isPresenting===!1||nt.hasDepthSensing()===!1,Wt&&bt.addToRenderList(A,T),this.info.autoReset===!0&&this.info.reset(),ce===!0&&K.beginShadows();let W=M.state.shadowsArray;if(dt.render(W,T,F),ce===!0&&K.endShadows(),(V&&I.hasRenderPass())===!1){let Et=A.opaque,gt=A.transmissive;if(M.setupLights(),F.isArrayCamera){let Mt=F.cameras;if(gt.length>0)for(let Lt=0,Ft=Mt.length;Lt<Ft;Lt++){let $t=Mt[Lt];jl(Et,gt,T,$t)}Wt&&bt.render(T);for(let Lt=0,Ft=Mt.length;Lt<Ft;Lt++){let $t=Mt[Lt];Ql(A,T,$t,$t.viewport)}}else gt.length>0&&jl(Et,gt,T,F),Wt&&bt.render(T),Ql(A,T,F)}X!==null&&z===0&&(Ut.updateMultisampleRenderTarget(X),Ut.updateRenderTargetMipmap(X)),V&&I.end(w),T.isScene===!0&&T.onAfterRender(w,T,F),_t.resetDefaultState(),G=-1,Y=null,S.pop(),S.length>0?(M=S[S.length-1],Ut.setTextureUnits(M.state.textureUnits),ce===!0&&K.setGlobalState(w.clippingPlanes,M.state.camera)):M=null,_.pop(),_.length>0?A=_[_.length-1]:A=null,P!==null&&P.renderEnd()};function go(T,F,q,V){if(T.visible===!1)return;if(T.layers.test(F.layers)){if(T.isGroup)q=T.renderOrder;else if(T.isLOD)T.autoUpdate===!0&&T.update(F);else if(T.isLight)M.pushLight(T),T.castShadow&&M.pushShadow(T);else if(T.isSprite){let Et=F.isArrayCamera?be:Ht;if(!T.frustumCulled||T.intersectsFrustum(Et)){V&&de.setFromMatrixPosition(T.matrixWorld).applyMatrix4(ae);let gt=tt.update(T),Mt=T.material;Mt.visible&&A.push(T,gt,Mt,q,de.z,null,F)}}else if(T.isMesh||T.isLine||T.isPoints){let Et=F.isArrayCamera?be:Ht;if(!T.frustumCulled||T.intersectsFrustum(Et)){let gt=tt.update(T),Mt=T.material;if(V&&(T.boundingSphere!==void 0?(T.boundingSphere===null&&T.computeBoundingSphere(),de.copy(T.boundingSphere.center)):(gt.boundingSphere===null&&gt.computeBoundingSphere(),de.copy(gt.boundingSphere.center)),de.applyMatrix4(T.matrixWorld).applyMatrix4(ae)),Array.isArray(Mt)){let Lt=gt.groups;for(let Ft=0,$t=Lt.length;Ft<$t;Ft++){let At=Lt[Ft],Zt=Mt[At.materialIndex];Zt&&Zt.visible&&A.push(T,gt,Zt,q,de.z,At,F)}}else Mt.visible&&A.push(T,gt,Mt,q,de.z,null,F)}}}let mt=T.children;for(let Et=0,gt=mt.length;Et<gt;Et++)go(mt[Et],F,q,V)}function Ql(T,F,q,V){let{opaque:W,transmissive:mt,transparent:Et}=T;M.setupLightsView(q),ce===!0&&K.setGlobalState(w.clippingPlanes,q),V&&ct.viewport(et.copy(V)),W.length>0&&js(W,F,q),mt.length>0&&js(mt,F,q),Et.length>0&&js(Et,F,q),ct.buffers.depth.setTest(!0),ct.buffers.depth.setMask(!0),ct.buffers.color.setMask(!0),ct.setPolygonOffset(!1)}function jl(T,F,q,V){if((q.isScene===!0?q.overrideMaterial:null)!==null)return;if(M.state.transmissionRenderTarget[V.id]===void 0){let At=ee.has("EXT_color_buffer_half_float")||ee.has("EXT_color_buffer_float");M.state.transmissionRenderTarget[V.id]=new si(1,1,{generateMipmaps:!0,type:At?yi:je,minFilter:Tn,samples:Math.max(4,qt.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:Kt.workingColorSpace})}let mt=M.state.transmissionRenderTarget[V.id],Et=V.viewport||et;mt.setSize(Et.z*w.transmissionResolutionScale,Et.w*w.transmissionResolutionScale);let gt=w.getRenderTarget(),Mt=w.getActiveCubeFace(),Lt=w.getActiveMipmapLevel();w.setRenderTarget(mt),w.getClearColor(Z),st=w.getClearAlpha(),st<1&&w.setClearColor(16777215,.5),w.clear(),Wt&&bt.render(q);let Ft=w.toneMapping;w.toneMapping=Li;let $t=V.viewport;if(V.viewport!==void 0&&(V.viewport=void 0),M.setupLightsView(V),ce===!0&&K.setGlobalState(w.clippingPlanes,V),js(T,q,V),Ut.updateMultisampleRenderTarget(mt),Ut.updateRenderTargetMipmap(mt),ee.has("WEBGL_multisampled_render_to_texture")===!1){let At=!1;for(let Zt=0,Se=F.length;Zt<Se;Zt++){let fe=F[Zt],{object:ue,geometry:ke,material:Tt,group:Je}=fe;if(Tt.side===ze&&ue.layers.test(V.layers)){let se=Tt.side;Tt.side=Be,Tt.needsUpdate=!0,tc(ue,q,V,ke,Tt,Je),Tt.side=se,Tt.needsUpdate=!0,At=!0}}At===!0&&(Ut.updateMultisampleRenderTarget(mt),Ut.updateRenderTargetMipmap(mt))}w.setRenderTarget(gt,Mt,Lt),w.setClearColor(Z,st),$t!==void 0&&(V.viewport=$t),w.toneMapping=Ft}function js(T,F,q){let V=F.isScene===!0?F.overrideMaterial:null;for(let W=0,mt=T.length;W<mt;W++){let Et=T[W],{object:gt,geometry:Mt,group:Lt}=Et,Ft=Et.material;Ft.allowOverride===!0&&V!==null&&(Ft=V),gt.layers.test(q.layers)&&tc(gt,F,q,Mt,Ft,Lt)}}function tc(T,F,q,V,W,mt){P!==null&&W.isNodeMaterial&&P.setObject(T,W),T.onBeforeRender(w,F,q,V,W,mt),T.modelViewMatrix.multiplyMatrices(q.matrixWorldInverse,T.matrixWorld),T.normalMatrix.getNormalMatrix(T.modelViewMatrix),W.onBeforeRender(w,F,q,V,T,mt),W.transparent===!0&&W.side===ze&&W.forceSinglePass===!1?(W.side=Be,W.needsUpdate=!0,w.renderBufferDirect(q,F,V,W,T,mt),W.side=on,W.needsUpdate=!0,w.renderBufferDirect(q,F,V,W,T,mt),W.side=ze):w.renderBufferDirect(q,F,V,W,T,mt),T.onAfterRender(w,F,q,V,W,mt)}function ec(T){let F=0;for(let q of T)q.texture!==null&&F++;return F}function os(T,F,q){F.isScene!==!0&&(F=Rt);let V=Pt.get(T),W=M.state.lights,mt=M.state.shadowsArray,Et=W.state.version,gt=Q.getParameters(T,W.state,mt,F,q,M.state.lightProbeGridArray),Mt=Q.getProgramCacheKey(gt),Lt=V.programs;V.environment=T.isMeshStandardMaterial||T.isMeshLambertMaterial||T.isMeshPhongMaterial?F.environment:null,V.fog=F.fog;let Ft=T.isMeshStandardMaterial||T.isMeshLambertMaterial&&!T.envMap||T.isMeshPhongMaterial&&!T.envMap;V.envMap=L.get(T.envMap||V.environment,Ft),V.envMapRotation=V.environment!==null&&T.envMap===null?F.environmentRotation:T.envMapRotation,Lt===void 0&&(T.addEventListener("dispose",Xt),Lt=new Map,V.programs=Lt,V.programVariants=new Map);let $t=Lt.get(Mt);if($t!==void 0){if(V.currentProgram===$t&&V.lightsStateVersion===Et)return nc(T,gt),$t}else gt.uniforms=Q.getUniforms(T),P!==null&&T.isNodeMaterial&&P.build(T,q,gt),T.onBeforeCompile(gt,w),$t=Q.acquireProgram(gt,Mt),Lt.set(Mt,$t),V.uniforms=gt.uniforms;let At=V.uniforms;return(!T.isShaderMaterial&&!T.isRawShaderMaterial||T.clipping===!0)&&(At.clippingPlanes=K.uniform),nc(T,gt),V.needsLights=Su(T),V.lightsStateVersion=Et,V.needsLights&&(At.ambientLightColor.value=W.state.ambient,At.sunLights.value=W.state.sun,At.sunLightShadows.value=W.state.sunShadow,At.directionalLights.value=W.state.directional,At.directionalLightShadows.value=W.state.directionalShadow,At.spotLights.value=W.state.spot,At.spotLightShadows.value=W.state.spotShadow,At.rectAreaLights.value=W.state.rectArea,At.ltc_1.value=W.state.rectAreaLTC1,At.ltc_2.value=W.state.rectAreaLTC2,At.pointLights.value=W.state.point,At.pointLightShadows.value=W.state.pointShadow,At.hemisphereLights.value=W.state.hemi,At.sunShadowMatrix.value=W.state.sunShadowMatrix,At.sunShadowCascade.value=W.state.sunShadowCascade,At.directionalShadowMatrix.value=W.state.directionalShadowMatrix,At.spotLightMatrix.value=W.state.spotLightMatrix,At.spotLightMap.value=W.state.spotLightMap,At.pointShadowMatrix.value=W.state.pointShadowMatrix),V.numLightProbeGrids=ec(M.state.lightProbeGridArray),V.currentProgram=$t,V.uniformsList=null,$t}function vu(T,F,q,V,W){let mt=Pt.get(T),Et=mt.currentProgram.id+","+V+","+W,gt=mt.programVariants.get(Et);return gt===void 0?(gt=os(T,F,q),mt.programVariants.set(Et,gt)):(mt.currentProgram=gt,mt.uniformsList=null,mt.outputColorSpace=V,mt.toneMapping=W),gt}function ic(T){if(T.uniformsList===null){let F=T.currentProgram.getUniforms();T.uniformsList=ns.seqWithValue(F.seq,T.uniforms)}return T.uniformsList}function nc(T,F){let q=Pt.get(T);q.outputColorSpace=F.outputColorSpace,q.batching=F.batching,q.batchingColor=F.batchingColor,q.instancing=F.instancing,q.instancingColor=F.instancingColor,q.instancingMorph=F.instancingMorph,q.skinning=F.skinning,q.morphTargets=F.morphTargets,q.morphNormals=F.morphNormals,q.morphColors=F.morphColors,q.morphTargetsCount=F.morphTargetsCount,q.numClippingPlanes=F.numClippingPlanes,q.numIntersection=F.numClipIntersection,q.vertexAlphas=F.vertexAlphas,q.vertexTangents=F.vertexTangents,q.toneMapping=F.toneMapping}function yu(T,F,q,V,W){F.isScene!==!0&&(F=Rt),Ut.resetTextureUnits();let mt=F.fog,Et=V.isMeshStandardMaterial||V.isMeshLambertMaterial||V.isMeshPhongMaterial?F.environment:null,gt=X===null?w.outputColorSpace:X.isXRRenderTarget===!0?X.texture.colorSpace:Kt.workingColorSpace,Mt=V.isMeshStandardMaterial||V.isMeshLambertMaterial&&!V.envMap||V.isMeshPhongMaterial&&!V.envMap,Lt=L.get(V.envMap||Et,Mt),Ft=V.vertexColors===!0&&!!q.attributes.color&&q.attributes.color.itemSize===4,$t=!!q.attributes.tangent&&(!!V.normalMap||V.anisotropy>0),At=!!q.morphAttributes.position,Zt=!!q.morphAttributes.normal,Se=!!q.morphAttributes.color,fe=Li;V.toneMapped&&(X===null||X.isXRRenderTarget===!0)&&(fe=w.toneMapping);let ue=q.morphAttributes.position||q.morphAttributes.normal||q.morphAttributes.color,ke=ue!==void 0?ue.length:0,Tt=Pt.get(V),Je=M.state.lights;if(ce===!0&&(Ne===!0||T!==Y)){let me=T===Y&&V.id===G;K.setState(V,T,me)}let se=!1,fn=!1;V.version===Tt.__version?Tt.needsLights&&Tt.lightsStateVersion!==Je.state.version||W.isBatchedMesh&&Tt.batching===!1||!W.isBatchedMesh&&Tt.batching===!0||W.isBatchedMesh&&Tt.batchingColor===!0&&W._colorsTexture===null||W.isBatchedMesh&&Tt.batchingColor===!1&&W._colorsTexture!==null||W.isInstancedMesh&&Tt.instancing===!1||!W.isInstancedMesh&&Tt.instancing===!0||W.isSkinnedMesh&&Tt.skinning===!1||!W.isSkinnedMesh&&Tt.skinning===!0||W.isInstancedMesh&&Tt.instancingColor===!0&&W.instanceColor===null||W.isInstancedMesh&&Tt.instancingColor===!1&&W.instanceColor!==null||W.isInstancedMesh&&Tt.instancingMorph===!0&&W.morphTexture===null||W.isInstancedMesh&&Tt.instancingMorph===!1&&W.morphTexture!==null||Tt.envMap!==Lt||V.fog===!0&&Tt.fog!==mt||Tt.numClippingPlanes!==void 0&&(Tt.numClippingPlanes!==K.numPlanes||Tt.numIntersection!==K.numIntersection)||Tt.vertexAlphas!==Ft||Tt.vertexTangents!==$t||Tt.morphTargets!==At||Tt.morphNormals!==Zt||Tt.morphColors!==Se||Tt.morphTargetsCount!==ke||Tt.numLightProbeGrids!==ec(M.state.lightProbeGridArray)?se=!0:(Tt.outputColorSpace!==gt||Tt.toneMapping!==fe)&&(fn=!0):(se=!0,Tt.__version=V.version);let Ge=Tt.currentProgram;(se===!0||fn===!0)&&(Ge=fn===!0?vu(V,F,W,gt,fe):os(V,F,W),P&&V.isNodeMaterial&&P.onUpdateProgram(V,Ge,Tt));let tr=!1,qi=!1,pn=!1,ie=Ge.getUniforms(),De=Tt.uniforms;if(ct.useProgram(Ge.program)&&(tr=!0,qi=!0,pn=!0),V.id!==G&&(G=V.id,qi=!0),tr||Y!==T){ct.buffers.depth.getReversed()&&T.reversedDepth!==!0&&(T._reversedDepth=!0,T.updateProjectionMatrix()),ie.setValue(B,"projectionMatrix",T.projectionMatrix),ie.setValue(B,"viewMatrix",T.matrixWorldInverse);let we=ie.map.cameraPosition;we!==void 0&&we.setValue(B,Pe.setFromMatrixPosition(T.matrixWorld)),qt.logarithmicDepthBuffer&&ie.setValue(B,"logDepthBufFC",2/(Math.log(T.far+1)/Math.LN2)),(V.isMeshPhongMaterial||V.isMeshToonMaterial||V.isMeshLambertMaterial||V.isMeshBasicMaterial||V.isMeshStandardMaterial||V.isShaderMaterial)&&ie.setValue(B,"isOrthographic",T.isOrthographicCamera===!0),Y!==T&&(Y=T,qi=!0,pn=!0)}if(Tt.needsLights&&(Je.state.sunShadowMap.length>0&&ie.setValue(B,"sunShadowMap",Je.state.sunShadowMap,Ut),Je.state.directionalShadowMap.length>0&&ie.setValue(B,"directionalShadowMap",Je.state.directionalShadowMap,Ut),Je.state.spotShadowMap.length>0&&ie.setValue(B,"spotShadowMap",Je.state.spotShadowMap,Ut),Je.state.pointShadowMap.length>0&&ie.setValue(B,"pointShadowMap",Je.state.pointShadowMap,Ut)),W.isSkinnedMesh){ie.setOptional(B,W,"bindMatrix"),ie.setOptional(B,W,"bindMatrixInverse");let me=W.skeleton;me&&(me.boneTexture===null&&me.computeBoneTexture(),ie.setValue(B,"boneTexture",me.boneTexture,Ut))}W.isBatchedMesh&&(ie.setOptional(B,W,"batchingTexture"),ie.setValue(B,"batchingTexture",W._matricesTexture,Ut),ie.setOptional(B,W,"batchingIdTexture"),ie.setValue(B,"batchingIdTexture",W._indirectTexture,Ut),ie.setOptional(B,W,"batchingColorTexture"),W._colorsTexture!==null&&ie.setValue(B,"batchingColorTexture",W._colorsTexture,Ut));let di=q.morphAttributes;if((di.position!==void 0||di.normal!==void 0||di.color!==void 0)&&U.update(W,q,Ge),(qi||Tt.receiveShadow!==W.receiveShadow)&&(Tt.receiveShadow=W.receiveShadow,ie.setValue(B,"receiveShadow",W.receiveShadow)),(V.isMeshStandardMaterial||V.isMeshLambertMaterial||V.isMeshPhongMaterial)&&V.envMap===null&&F.environment!==null&&(De.envMapIntensity.value=F.environmentIntensity),De.dfgLUT!==void 0&&(De.dfgLUT.value=ng()),qi){if(ie.setValue(B,"toneMappingExposure",w.toneMappingExposure),Tt.needsLights&&Mu(De,pn),mt&&V.fog===!0&&ut.refreshFogUniforms(De,mt),ut.refreshMaterialUniforms(De,V,at,ft,M.state.transmissionRenderTarget[T.id]),Tt.needsLights&&Tt.numLightProbeGrids>0){let me=y,we=0;for(let Si of M.state.lightProbeGridArray)Si.texture!==null&&(me.textures[we]=Si.texture,me.min[we]=Si.boundingBox.min,me.max[we]=Si.boundingBox.max,me.resolution[we]=Si.resolution,me.intensity[we]=Si.intensity,we++);for(let Si in me)me[Si].length=we;De.probesSH.value=me.textures,De.probesMin.value=me.min,De.probesMax.value=me.max,De.probesResolution.value=me.resolution,De.probesIntensity.value=me.intensity}ns.upload(B,ic(Tt),De,Ut)}if(V.isShaderMaterial&&V.uniformsNeedUpdate===!0&&(ns.upload(B,ic(Tt),De,Ut),V.uniformsNeedUpdate=!1),V.isSpriteMaterial&&ie.setValue(B,"center",W.center),ie.setValue(B,"modelViewMatrix",W.modelViewMatrix),ie.setValue(B,"normalMatrix",W.normalMatrix),ie.setValue(B,"modelMatrix",W.matrixWorld),V.uniformsGroups!==void 0){let me=V.uniformsGroups;for(let we=0,Si=me.length;we<Si;we++){let rc=me[we];xt.update(rc,Ge),xt.bind(rc,Ge)}}return Ge}function Mu(T,F){T.ambientLightColor.needsUpdate=F,T.sunLights.needsUpdate=F,T.sunLightShadows.needsUpdate=F,T.directionalLights.needsUpdate=F,T.directionalLightShadows.needsUpdate=F,T.pointLights.needsUpdate=F,T.pointLightShadows.needsUpdate=F,T.spotLights.needsUpdate=F,T.spotLightShadows.needsUpdate=F,T.rectAreaLights.needsUpdate=F,T.hemisphereLights.needsUpdate=F}function Su(T){return T.isMeshLambertMaterial||T.isMeshToonMaterial||T.isMeshPhongMaterial||T.isMeshStandardMaterial||T.isShadowMaterial||T.isShaderMaterial&&T.lights===!0}this.getActiveCubeFace=function(){return k},this.getActiveMipmapLevel=function(){return z},this.getRenderTarget=function(){return X},this.setRenderTargetTextures=function(T,F,q){let V=Pt.get(T);V.__autoAllocateDepthBuffer=T.resolveDepthBuffer===!1,V.__autoAllocateDepthBuffer===!1&&(V.__useRenderToTexture=!1),Pt.get(T.texture).__webglTexture=F,Pt.get(T.depthTexture).__webglTexture=V.__autoAllocateDepthBuffer?void 0:q,V.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(T,F){let q=Pt.get(T);q.__webglFramebuffer=F,q.__useDefaultFramebuffer=F===void 0},this.setRenderTarget=function(T,F=0,q=0){X=T,k=F,z=q;let V=null,W=!1,mt=!1;if(T){let gt=Pt.get(T);if(gt.__useDefaultFramebuffer!==void 0){ct.bindFramebuffer(B.FRAMEBUFFER,gt.__webglFramebuffer),et.copy(T.viewport),ot.copy(T.scissor),It=T.scissorTest,ct.viewport(et),ct.scissor(ot),ct.setScissorTest(It),G=-1;return}else if(gt.__webglFramebuffer===void 0)Ut.setupRenderTarget(T);else if(gt.__hasExternalTextures)Ut.rebindTextures(T,Pt.get(T.texture).__webglTexture,Pt.get(T.depthTexture).__webglTexture);else if(T.depthBuffer){let Ft=T.depthTexture;if(gt.__boundDepthTexture!==Ft){if(Ft!==null&&Pt.has(Ft)&&(T.width!==Ft.image.width||T.height!==Ft.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Ut.setupDepthRenderbuffer(T)}}let Mt=T.texture;(Mt.isData3DTexture||Mt.isDataArrayTexture||Mt.isCompressedArrayTexture)&&(mt=!0);let Lt=Pt.get(T).__webglFramebuffer;T.isWebGLCubeRenderTarget?(Array.isArray(Lt[F])?V=Lt[F][q]:V=Lt[F],W=!0):T.samples>0&&Ut.useMultisampledRTT(T)===!1?V=Pt.get(T).__webglMultisampledFramebuffer:Array.isArray(Lt)?V=Lt[q]:V=Lt,et.copy(T.viewport),ot.copy(T.scissor),It=T.scissorTest}else et.copy(wt).multiplyScalar(at).round(),ot.copy(jt).multiplyScalar(at).round(),It=re;if(q!==0&&(V=C),ct.bindFramebuffer(B.FRAMEBUFFER,V)&&ct.drawBuffers(T,V),ct.viewport(et),ct.scissor(ot),ct.setScissorTest(It),W){let gt=Pt.get(T.texture);B.framebufferTexture2D(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_CUBE_MAP_POSITIVE_X+F,gt.__webglTexture,q)}else if(mt){let gt=F;for(let Mt=0;Mt<T.textures.length;Mt++){let Lt=Pt.get(T.textures[Mt]);B.framebufferTextureLayer(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0+Mt,Lt.__webglTexture,q,gt)}}else if(T!==null&&q!==0){let gt=Pt.get(T.texture);B.framebufferTexture2D(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,gt.__webglTexture,q)}G=-1};function sc(T){let F=Pt.get(T);return(F.__readFormat!==T.format||F.__readType!==T.type)&&(F.__readFormat=T.format,F.__readType=T.type,F.__formatReadable=qt.textureFormatReadable(T.format),F.__typeReadable=qt.textureTypeReadable(T.type)),F}this.readRenderTargetPixels=function(T,F,q,V,W,mt,Et,gt=0){if(!(T&&T.isWebGLRenderTarget)){Nt("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Mt=Pt.get(T).__webglFramebuffer;if(T.isWebGLCubeRenderTarget&&Et!==void 0&&(Mt=Mt[Et]),Array.isArray(Mt)&&(Mt=Mt[0]),Mt){let Lt=ct.getBoundFramebuffer(B.READ_FRAMEBUFFER);ct.bindFramebuffer(B.READ_FRAMEBUFFER,Mt);try{let Ft=T.textures[gt],$t=Ft.format,At=Ft.type;T.textures.length>1&&B.readBuffer(B.COLOR_ATTACHMENT0+gt);let Zt=sc(Ft);if(Zt.__formatReadable===!1){Nt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(Zt.__typeReadable===!1){Nt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}F>=0&&F<=T.width-V&&q>=0&&q<=T.height-W&&B.readPixels(F,q,V,W,lt.convert($t),lt.convert(At),mt)}finally{ct.bindFramebuffer(B.READ_FRAMEBUFFER,Lt)}}},this.readRenderTargetPixelsAsync=async function(T,F,q,V,W,mt,Et,gt=0){if(!(T&&T.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Mt=Pt.get(T).__webglFramebuffer;if(T.isWebGLCubeRenderTarget&&Et!==void 0&&(Mt=Mt[Et]),Array.isArray(Mt)&&(Mt=Mt[0]),Mt)if(F>=0&&F<=T.width-V&&q>=0&&q<=T.height-W){let Lt=ct.getBoundFramebuffer(B.READ_FRAMEBUFFER);ct.bindFramebuffer(B.READ_FRAMEBUFFER,Mt);let Ft=T.textures[gt],$t=Ft.format,At=Ft.type;T.textures.length>1&&B.readBuffer(B.COLOR_ATTACHMENT0+gt);let Zt=sc(Ft);if(Zt.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(Zt.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Se=B.createBuffer();B.bindBuffer(B.PIXEL_PACK_BUFFER,Se),B.bufferData(B.PIXEL_PACK_BUFFER,mt.byteLength,B.STREAM_READ),B.readPixels(F,q,V,W,lt.convert($t),lt.convert(At),0),B.bindBuffer(B.PIXEL_PACK_BUFFER,null),ct.bindFramebuffer(B.READ_FRAMEBUFFER,Lt);let fe=B.fenceSync(B.SYNC_GPU_COMMANDS_COMPLETE,0);return B.flush(),await _h(B,fe,4),B.bindBuffer(B.PIXEL_PACK_BUFFER,Se),B.getBufferSubData(B.PIXEL_PACK_BUFFER,0,mt),B.bindBuffer(B.PIXEL_PACK_BUFFER,null),B.deleteBuffer(Se),B.deleteSync(fe),mt}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(T,F=null,q=0){let V=Math.pow(2,-q),W=Math.floor(T.image.width*V),mt=Math.floor(T.image.height*V),Et=F!==null?F.x:0,gt=F!==null?F.y:0;Ut.setTexture2D(T,0),ct.activeTexture(B.TEXTURE0),B.copyTexSubImage2D(B.TEXTURE_2D,q,0,0,Et,gt,W,mt),ct.unbindTexture()},this.copyTextureToTexture=function(T,F,q=null,V=null,W=0,mt=0){let Et,gt,Mt,Lt,Ft,$t,At,Zt,Se,fe=T.isCompressedTexture?T.mipmaps[mt]:T.image;if(q!==null)Et=q.max.x-q.min.x,gt=q.max.y-q.min.y,Mt=q.isBox3?q.max.z-q.min.z:1,Lt=q.min.x,Ft=q.min.y,$t=q.isBox3?q.min.z:0;else{let ie=Math.pow(2,-W);Et=Math.floor(T.width*ie),gt=Math.floor(T.height*ie),T.isDataArrayTexture?Mt=fe.depth:T.isData3DTexture?Mt=Math.floor(fe.depth*ie):Mt=1,Lt=0,Ft=0,$t=0}V!==null?(At=V.x,Zt=V.y,Se=V.z):(At=0,Zt=0,Se=0);let ue=lt.convert(F.format),ke=lt.convert(F.type),Tt;F.isData3DTexture?(Ut.setTexture3D(F,0),Tt=B.TEXTURE_3D):F.isDataArrayTexture||F.isCompressedArrayTexture?(Ut.setTexture2DArray(F,0),Tt=B.TEXTURE_2D_ARRAY):(Ut.setTexture2D(F,0),Tt=B.TEXTURE_2D),ct.activeTexture(B.TEXTURE0),ct.pixelStorei(B.UNPACK_FLIP_Y_WEBGL,F.flipY),ct.pixelStorei(B.UNPACK_PREMULTIPLY_ALPHA_WEBGL,F.premultiplyAlpha),ct.pixelStorei(B.UNPACK_ALIGNMENT,F.unpackAlignment);let Je=ct.getParameter(B.UNPACK_ROW_LENGTH),se=ct.getParameter(B.UNPACK_IMAGE_HEIGHT),fn=ct.getParameter(B.UNPACK_SKIP_PIXELS),Ge=ct.getParameter(B.UNPACK_SKIP_ROWS),tr=ct.getParameter(B.UNPACK_SKIP_IMAGES);ct.pixelStorei(B.UNPACK_ROW_LENGTH,fe.width),ct.pixelStorei(B.UNPACK_IMAGE_HEIGHT,fe.height),ct.pixelStorei(B.UNPACK_SKIP_PIXELS,Lt),ct.pixelStorei(B.UNPACK_SKIP_ROWS,Ft),ct.pixelStorei(B.UNPACK_SKIP_IMAGES,$t);let qi=T.isDataArrayTexture||T.isData3DTexture,pn=F.isDataArrayTexture||F.isData3DTexture;if(T.isDepthTexture){let ie=Pt.get(T),De=Pt.get(F),di=Pt.get(ie.__renderTarget),me=Pt.get(De.__renderTarget);ct.bindFramebuffer(B.READ_FRAMEBUFFER,di.__webglFramebuffer),ct.bindFramebuffer(B.DRAW_FRAMEBUFFER,me.__webglFramebuffer);for(let we=0;we<Mt;we++)qi&&(B.framebufferTextureLayer(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,Pt.get(T).__webglTexture,W,$t+we),B.framebufferTextureLayer(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,Pt.get(F).__webglTexture,mt,Se+we)),B.blitFramebuffer(Lt,Ft,Lt+Et,Ft+gt,At,Zt,At+Et,Zt+gt,B.DEPTH_BUFFER_BIT,B.NEAREST);ct.bindFramebuffer(B.READ_FRAMEBUFFER,null),ct.bindFramebuffer(B.DRAW_FRAMEBUFFER,null)}else if(W!==0||T.isRenderTargetTexture||Pt.has(T)){let ie=Pt.get(T),De=Pt.get(F);ct.bindFramebuffer(B.READ_FRAMEBUFFER,D),ct.bindFramebuffer(B.DRAW_FRAMEBUFFER,N);for(let di=0;di<Mt;di++)qi?B.framebufferTextureLayer(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,ie.__webglTexture,W,$t+di):B.framebufferTexture2D(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,ie.__webglTexture,W),pn?B.framebufferTextureLayer(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,De.__webglTexture,mt,Se+di):B.framebufferTexture2D(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,De.__webglTexture,mt),W!==0?B.blitFramebuffer(Lt,Ft,Lt+Et,Ft+gt,At,Zt,At+Et,Zt+gt,B.COLOR_BUFFER_BIT,B.NEAREST):pn?B.copyTexSubImage3D(Tt,mt,At,Zt,Se+di,Lt,Ft,Et,gt):B.copyTexSubImage2D(Tt,mt,At,Zt,Lt,Ft,Et,gt);ct.bindFramebuffer(B.READ_FRAMEBUFFER,null),ct.bindFramebuffer(B.DRAW_FRAMEBUFFER,null)}else pn?T.isDataTexture||T.isData3DTexture?B.texSubImage3D(Tt,mt,At,Zt,Se,Et,gt,Mt,ue,ke,fe.data):F.isCompressedArrayTexture?B.compressedTexSubImage3D(Tt,mt,At,Zt,Se,fe.width,fe.height,Mt,ue,fe.data):B.texSubImage3D(Tt,mt,At,Zt,Se,Et,gt,Mt,ue,ke,fe):T.isDataTexture?B.texSubImage2D(B.TEXTURE_2D,mt,At,Zt,Et,gt,ue,ke,fe.data):T.isCompressedTexture?B.compressedTexSubImage2D(B.TEXTURE_2D,mt,At,Zt,fe.width,fe.height,ue,fe.data):B.texSubImage2D(B.TEXTURE_2D,mt,At,Zt,Et,gt,ue,ke,fe);ct.pixelStorei(B.UNPACK_ROW_LENGTH,Je),ct.pixelStorei(B.UNPACK_IMAGE_HEIGHT,se),ct.pixelStorei(B.UNPACK_SKIP_PIXELS,fn),ct.pixelStorei(B.UNPACK_SKIP_ROWS,Ge),ct.pixelStorei(B.UNPACK_SKIP_IMAGES,tr),mt===0&&F.generateMipmaps===!0&&F.mipmapsAutoUpdate===!0&&B.generateMipmap(Tt),ct.unbindTexture()},this.initRenderTarget=function(T){Pt.get(T).__webglFramebuffer===void 0&&Ut.setupRenderTarget(T)},this.initTexture=function(T){T.isCubeTexture?Ut.setTextureCube(T,0):T.isData3DTexture?Ut.setTexture3D(T,0):T.isDataArrayTexture||T.isCompressedArrayTexture?Ut.setTexture2DArray(T,0):Ut.setTexture2D(T,0),ct.unbindTexture()},this.resetState=function(){k=0,z=0,X=null,ct.reset(),_t.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return li}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=Kt._getDrawingBufferColorSpace(t),e.unpackColorSpace=Kt._getUnpackColorSpace()}}});var ro,eu=He(()=>{so();ti();ro=class{constructor(t,e=16/9){this.city=t,this.camera=new $e(ve.BASE_FOV,e,.2,2600),this.yaw=0,this.pitch=-.14,this.fov=ve.BASE_FOV,this.dist=ve.BASE_DIST,this.currentDist=ve.BASE_DIST,this.roll=0,this.lookAheadX=0,this.lookAheadY=0,this.lookAheadZ=0,this.manualLookIdle=0,this.aimDir=new O(0,0,-1),this._pivot=new O,this._desiredPos=new O,this._lookAt=new O,this._right=new O,this._up=new O}resize(t,e){this.camera.aspect=t/Math.max(1,e),this.camera.updateProjectionMatrix()}reset(t=0,e=-.14){this.yaw=t,this.pitch=e,this.fov=ve.BASE_FOV,this.dist=ve.BASE_DIST,this.currentDist=ve.BASE_DIST,this.roll=0,this.lookAheadX=0,this.lookAheadY=0,this.lookAheadZ=0,this.manualLookIdle=0}applyLookDelta(t,e){(Math.abs(t)>1e-5||Math.abs(e)>1e-5)&&(this.yaw-=t,this.pitch=Math.max(ve.MIN_PITCH,Math.min(ve.MAX_PITCH,this.pitch-e)),this.manualLookIdle=0)}getAimDirection(t=this.aimDir){let e=Math.cos(this.pitch);return t.set(-Math.sin(this.yaw)*e,Math.sin(this.pitch),-Math.cos(this.yaw)*e).normalize(),t}update(t,e,i=!1){let s=Math.min(Math.max(t,1e-4),.05);this.manualLookIdle+=s;let r=e.speed,a=Math.hypot(e.vx,e.vz);if((i||this.manualLookIdle>.85)&&a>8){let D=Math.atan2(-e.vx,-e.vz)-this.yaw;for(;D>Math.PI;)D-=Math.PI*2;for(;D<-Math.PI;)D+=Math.PI*2;let N=i?3.4:1.05;if(this.yaw+=D*(1-Math.exp(-s*N)),i){let k=e.state===j.DIVE?-.45:e.vy>8?.08:-.12;this.pitch+=(k-this.pitch)*(1-Math.exp(-s*2.5))}}let o=Math.min(1,Math.max(0,(r-10)/52)),l=e.state===j.DIVE?7.5:e.state===j.AIR_DASH?9.5:e.state===j.SWING&&e.reeling?4.5:0,c=Math.min(ve.MAX_FOV,ve.BASE_FOV+o*(ve.MAX_FOV-ve.BASE_FOV-4)+l);this.fov+=(c-this.fov)*(1-Math.exp(-s*5.2)),Math.abs(this.camera.fov-this.fov)>.02&&(this.camera.fov=this.fov,this.camera.updateProjectionMatrix());let h=e.state===j.SWING?1.15:e.state===j.DIVE?.85:0,u=Math.min(ve.MAX_DIST,ve.BASE_DIST+o*2.1+h);this.dist+=(u-this.dist)*(1-Math.exp(-s*4.5));let d=0,p=Math.cos(this.yaw),g=-Math.sin(this.yaw);if(e.state===j.WALL_RUN)d=e.wallSide*ve.WALL_ROLL_RAD;else if(e.state===j.SWING||r>14){let C=e.ax*p+e.az*g;d=Math.max(-ve.MAX_ROLL_RAD,Math.min(ve.MAX_ROLL_RAD,-C*.0042))}this.roll+=(d-this.roll)*(1-Math.exp(-s*4.2));let x=Math.min(1.9,r*.036),m=r>1?1/r:0,f=e.vx*m*x,v=Math.max(-.9,Math.min(1.2,e.vy*m*x*.6)),b=e.vz*m*x,y=1-Math.exp(-s*5.5);this.lookAheadX+=(f-this.lookAheadX)*y,this.lookAheadY+=(v-this.lookAheadY)*y,this.lookAheadZ+=(b-this.lookAheadZ)*y,this._pivot.set(e.x,e.y+ve.HEIGHT_OFFSET*.92,e.z);let A=this.getAimDirection(),M=-A.x,_=-A.y,S=-A.z;this._right.set(p,0,g).normalize(),this._up.crossVectors(this._right,A).normalize();let I=ve.CAM_RADIUS*.85,w=[[0,0],[I,I],[-I,I],[I,-I],[-I,-I]],R=this.dist;for(let C=0;C<w.length;C++){let D=this._pivot.x+this._right.x*w[C][0]+this._up.x*w[C][1],N=this._pivot.y+this._right.y*w[C][0]+this._up.y*w[C][1],k=this._pivot.z+this._right.z*w[C][0]+this._up.z*w[C][1],z=this.city.raycast(D,N,k,M,_,S,R+ve.CAM_RADIUS,-1,.05);z&&(R=Math.min(R,Math.max(.95,z.dist-ve.CAM_RADIUS)))}if(_<-1e-4){let C=(.45-this._pivot.y)/_;C>0&&C<R&&(R=Math.max(.95,C))}R<this.currentDist?this.currentDist=R:this.currentDist+=(R-this.currentDist)*(1-Math.exp(-s*7.5)),this._desiredPos.set(this._pivot.x+M*this.currentDist,Math.max(.45,this._pivot.y+_*this.currentDist),this._pivot.z+S*this.currentDist),this.city.getBuildingPenetration(this._desiredPos.x,this._desiredPos.y,this._desiredPos.z,-.15).depth>0&&this._desiredPos.lerp(this._pivot,.55),this.camera.position.copy(this._desiredPos),this._lookAt.set(this._pivot.x+A.x*16+this.lookAheadX,this._pivot.y+A.y*16+this.lookAheadY,this._pivot.z+A.z*16+this.lookAheadZ),this.camera.up.set(Math.sin(this.roll)*p,Math.cos(this.roll),Math.sin(this.roll)*g),this.camera.lookAt(this._lookAt)}}});function ao(n,t,e,i,s,r,a,o,l,c,h,u,d){let p=i-n,g=s-t,x=r-e,m=Math.hypot(p,g,x),f=(c+h)*.996,v=Math.abs(c-h)+.02;m<1e-5&&(p=0,g=-1,x=0,m=v);let b=p/m,y=g/m,A=x/m,M=Math.max(v,Math.min(f,m));d.set(n+b*M,t+y*M,e+A*M);let _=Math.max(-1,Math.min(1,(c*c+M*M-h*h)/(2*c*M))),S=Math.sqrt(Math.max(0,1-_*_)),I=a-(a*b+o*y+l*A)*b,w=o-(a*b+o*y+l*A)*y,R=l-(a*b+o*y+l*A)*A,P=Math.hypot(I,w,R);P<1e-4&&(I=-A,w=0,R=b,P=Math.hypot(I,w,R),P<1e-4&&(I=1,w=0,R=0,P=1)),I/=P,w/=P,R/=P,u.set(n+b*(c*_)+I*(c*S),t+y*(c*_)+w*(c*S),e+A*(c*_)+R*(c*S))}function un(n,t,e){iu.addVectors(t,e).multiplyScalar(.5),n.position.copy(iu),Cn.subVectors(e,t);let i=Cn.length();i>1e-5&&(Cn.divideScalar(i),nu.setFromUnitVectors(su,Cn),n.quaternion.copy(nu))}var Rn,hn,sg,Cn,iy,iu,nu,su,ql,Ks,ru=He(()=>{so();ti();Rn=new O,hn=new O,sg=new O,Cn=new O,iy=new O,iu=new O,nu=new qe,su=new O(0,1,0),ql=new le;Ks=class{constructor(t={}){this.isGhost=!!t.isGhost,this.group=new Ue,this.L_UPPER_ARM=.31,this.L_FOREARM=.29,this.L_THIGH=.44,this.L_SHIN=.44,this.stridePhase=0,this.lastFootStepHalf=0,this.landingSquash=0,this.landingSquashVel=0,this.leanPitch=0,this.leanRoll=0,this.bodyTiltQuat=new qe,this.targetTiltQuat=new qe,this.rollAngle=0,this.handWorldPos=new O,this.footstepTriggered=!1,this._buildMaterials(),this._buildRig(),this.isGhost||this._buildScarf()}_buildMaterials(){this.isGhost?(this.matSuit=new Ee({color:3729663,emissive:1489128,emissiveIntensity:.9,transparent:!0,opacity:.46,roughness:.2,depthWrite:!1}),this.matJacket=this.matSuit,this.matAccent=new Ee({color:12122367,emissive:5107967,emissiveIntensity:1.4,transparent:!0,opacity:.72,depthWrite:!1}),this.matDark=this.matSuit,this.matSkin=this.matSuit):(this.matJacket=new Ee({color:16054009,roughness:.42,metalness:.08}),this.matSuit=new Ee({color:1910323,roughness:.55,metalness:.12}),this.matAccent=new Ee({color:16734774,emissive:7019528,emissiveIntensity:.35,roughness:.32,metalness:.15}),this.matVisor=new Ee({color:3337471,emissive:1689840,emissiveIntensity:1.15,roughness:.15,metalness:.65}),this.matDark=new Ee({color:1120034,roughness:.4,metalness:.3}),this.matSkin=new Ee({color:2437185,roughness:.5}))}_buildRig(){this.bodyRoot=new Ue,this.group.add(this.bodyRoot),this.pelvisGroup=new Ue,this.bodyRoot.add(this.pelvisGroup);let t=new Mn(.128,.1,6,12);t.scale(1.16,.85,.78),this.pelvisMesh=new Gt(t,this.matSuit),this.pelvisMesh.castShadow=!this.isGhost,this.pelvisGroup.add(this.pelvisMesh);let e=new ci(.145,.138,.055,12);e.scale(1.14,1,.8);let i=new Gt(e,this.matAccent);i.position.y=.055,this.pelvisGroup.add(i),this.torsoGroup=new Ue,this.torsoGroup.position.set(0,.08,0),this.pelvisGroup.add(this.torsoGroup);let s=new ci(.185,.135,.42,12);s.scale(1.12,1,.72),this.chestMesh=new Gt(s,this.matJacket),this.chestMesh.position.set(0,.23,0),this.chestMesh.castShadow=!this.isGhost,this.torsoGroup.add(this.chestMesh);let r=new Mn(.085,.25,6,10);r.rotateZ(Math.PI*.5),r.scale(1,.82,.92);let a=new Gt(r,this.matDark);a.position.set(0,.41,0),a.castShadow=!this.isGhost,this.torsoGroup.add(a);let o=new Ce(.21,.24,.095),l=new Gt(o,this.matDark);l.position.set(0,.28,.135),l.castShadow=!this.isGhost,this.torsoGroup.add(l);let c=new Ce(.065,.14,.03),h=new Gt(c,this.matVisor||this.matAccent);h.position.set(0,.28,.182),this.torsoGroup.add(h),this.headGroup=new Ue,this.headGroup.position.set(0,.47,0),this.torsoGroup.add(this.headGroup);let u=new Gt(new ci(.052,.062,.09,10),this.matSkin);u.position.y=.04,this.headGroup.add(u);let d=new nn(.125,14,12);d.scale(.9,1.05,1.04);let p=new Gt(d,this.matJacket);p.position.set(0,.165,-.005),p.castShadow=!this.isGhost,this.headGroup.add(p);let g=new Gt(new Ce(.055,.045,.18),this.matDark);g.position.set(0,.265,.02),this.headGroup.add(g);let x=new ci(.119,.117,.068,14,1,!0,Math.PI*.68,Math.PI*.64),m=new Gt(x,this.matVisor||this.matAccent);m.position.set(0,.17,-.015),this.headGroup.add(m);let f=(y,A,M,_)=>{let S=new Mn((y+A)*.5,Math.max(.04,M-(y+A)),6,10),I=new Gt(S,_);return I.castShadow=!this.isGhost,this.bodyRoot.add(I),I},v=(y,A)=>{let M=new Gt(new nn(y,8,8),A);return M.castShadow=!this.isGhost,this.bodyRoot.add(M),M};this.armL={upper:f(.058,.048,this.L_UPPER_ARM,this.matJacket),fore:f(.046,.036,this.L_FOREARM,this.matSuit),elbow:v(.048,this.matDark),hand:v(.054,this.matAccent)},this.armR={upper:f(.058,.048,this.L_UPPER_ARM,this.matJacket),fore:f(.046,.036,this.L_FOREARM,this.matSuit),elbow:v(.048,this.matDark),hand:v(.054,this.matAccent)};let b=()=>{let y=new Ue,A=new Gt(new Ce(.11,.085,.24),this.matJacket);A.position.set(0,-.02,-.045),A.castShadow=!this.isGhost;let M=new Gt(new Ce(.116,.032,.25),this.matAccent);return M.position.set(0,-.058,-.045),y.add(A,M),this.bodyRoot.add(y),y};this.legL={thigh:f(.082,.064,this.L_THIGH,this.matSuit),shin:f(.06,.045,this.L_SHIN,this.matSuit),knee:v(.062,this.matDark),foot:b()},this.legR={thigh:f(.082,.064,this.L_THIGH,this.matSuit),shin:f(.06,.045,this.L_SHIN,this.matSuit),knee:v(.062,this.matDark),foot:b()},this._shL=new O,this._shR=new O,this._hipL=new O,this._hipR=new O,this._tArmL=new O,this._tArmR=new O,this._tLegL=new O,this._tLegR=new O,this._mid=new O,this._end=new O,this._pole=new O}_buildScarf(){this.scarfCount=7,this.scarfSegLen=.21,this.scarfNodes=[],this.scarfPrev=[];for(let i=0;i<this.scarfCount;i++)this.scarfNodes.push(new O(0,18,i*.2)),this.scarfPrev.push(new O(0,18,i*.2));let t=new Float32Array(this.scarfCount*2*3),e=[];for(let i=0;i<this.scarfCount-1;i++){let s=i*2,r=s+1,a=s+2,o=s+3;e.push(s,r,a,r,o,a)}this.scarfGeo=new Fe,this.scarfGeo.setAttribute("position",new ni(t,3)),this.scarfGeo.setIndex(e),this.scarfMat=new Ee({color:16734774,emissive:7346694,emissiveIntensity:.4,roughness:.5,side:ze}),this.scarfMesh=new Gt(this.scarfGeo,this.scarfMat),this.scarfMesh.frustumCulled=!1}getScarfMesh(){return this.scarfMesh||null}getRopeAttachWorldPos(t=new O){return t.copy(this.handWorldPos)}update(t,e){let i=Math.min(Math.max(t,1e-4),.05);if(this.footstepTriggered=!1,this.group.position.set(e.x,e.y,e.z),this.group.rotation.set(0,e.facingYaw,0),e.landingImpact>.5){let C=Math.min(.46,.14+e.landingImpact*.017);this.landingSquash=Math.min(.5,Math.max(this.landingSquash,C)),this.landingSquashVel=0,e.landingImpact=0}let a=-88*this.landingSquash-15.5*this.landingSquashVel;this.landingSquashVel+=a*i,this.landingSquash+=this.landingSquashVel*i,Math.abs(this.landingSquash)<.002&&Math.abs(this.landingSquashVel)<.01&&(this.landingSquash=0,this.landingSquashVel=0);let o=Math.max(0,Math.min(.52,this.landingSquash)),l=Math.hypot(e.vx,e.vz);if(e.state===j.GROUND&&l>.8){this.stridePhase+=i*(6.2+l*.55);let C=Math.floor(this.stridePhase/Math.PI);C!==this.lastFootStepHalf&&(this.lastFootStepHalf=C,this.footstepTriggered=!0)}else if(e.state===j.WALL_RUN){this.stridePhase+=i*(9.5+l*.42);let C=Math.floor(this.stridePhase/Math.PI);C!==this.lastFootStepHalf&&(this.lastFootStepHalf=C,this.footstepTriggered=!0)}else this.stridePhase+=i*2.2;let c=Math.sin(e.facingYaw),h=Math.cos(e.facingYaw),u=e.ax*h-e.az*c,d=e.ax*c+e.az*h,p=e.vx*h-e.vz*c,g=e.vx*c+e.vz*h,x=0,m=0,f=.02-o*.62,v=0,b=0;if(e.state===j.SWING&&e.ropeActive){let C=e.getActivePivot();if(C){let D=C.x-e.x,N=C.y-e.y,k=C.z-e.z,z=Math.hypot(D,N,k)||1,X=(D*h-k*c)/z,G=N/z,Y=(D*c+k*h)/z;m=Math.max(-.75,Math.min(.75,-X*.72-u*.012)),x=Math.max(-.78,Math.min(.65,Y*.55-Math.min(.32,l*.009)+e.vy*.012)),v=e.ropeHandSide*.28,f=.06}}else if(e.state===j.WALL_RUN)m=e.wallSide*.56,x=-.26,f=.02+Math.abs(Math.sin(this.stridePhase))*.06,v=Math.sin(this.stridePhase)*.16;else if(e.state===j.DIVE)x=-(.88+Math.atan2(-e.vy,Math.max(8,l))*.45),m=Math.max(-.35,Math.min(.35,-p*.02)),f=.08;else if(e.state===j.AIR_DASH)x=-.72,m=Math.max(-.28,Math.min(.28,-p*.018)),v=.25,f=.04;else if(e.state===j.ROLL)b=-(1-Math.max(0,e.rollTimer/rt.ROLL_DURATION))*Math.PI*2,x=-.25,f=-.34;else if(e.state===j.GROUND){x=-Math.min(.36,l*.019)+Math.max(-.22,Math.min(.22,d*.008)),m=Math.max(-.26,Math.min(.26,-u*.011));let C=Math.min(1,l/10);f=.02-o*.65+Math.abs(Math.sin(this.stridePhase))*.065*C,v=Math.sin(this.stridePhase)*.18*C}else x=Math.max(-.52,Math.min(.45,-Math.min(.28,l*.008)+e.vy*.016)),m=Math.max(-.35,Math.min(.35,-u*.012)),f=.04;let y=1-Math.exp(-i*13);this.leanPitch+=(x-this.leanPitch)*y,this.leanRoll+=(m-this.leanRoll)*y,this.bodyRoot.position.set(0,0,0),e.state===j.ROLL?(this.bodyRoot.rotation.set(b,0,0),this.pelvisGroup.position.set(0,-.28,0),this.pelvisGroup.rotation.set(.55,0,0),this.torsoGroup.rotation.set(.45,0,0)):(this.bodyRoot.rotation.set(0,0,0),this.pelvisGroup.position.set(0,f,0),this.pelvisGroup.rotation.set(this.leanPitch*.45,-v*.5,this.leanRoll*.65),this.torsoGroup.rotation.set(this.leanPitch*.55+o*.48,v,this.leanRoll*.35)),this.headGroup.rotation.set(-this.leanPitch*.45-o*.25,-v*.6,-this.leanRoll*.4),this.group.updateMatrixWorld(!0),ql.copy(this.bodyRoot.matrixWorld).invert(),this._localFromNode(this.torsoGroup,-.21,.38,0,this._shL),this._localFromNode(this.torsoGroup,.21,.38,0,this._shR),this._localFromNode(this.pelvisGroup,-.105,-.05,0,this._hipL),this._localFromNode(this.pelvisGroup,.105,-.05,0,this._hipR);let A=null;if(e.state===j.SWING&&e.ropeActive){let C=e.getActivePivot();C&&(A=Rn.set(C.x,C.y,C.z).applyMatrix4(ql))}let M=e.state===j.GROUND?Math.min(1,l/9):e.state===j.WALL_RUN?1:0,_=Math.sin(this.stridePhase);if(e.state===j.DIVE)this._tArmL.set(this._shL.x-.14,this._shL.y+.12,this._shL.z+.46),this._tArmR.set(this._shR.x+.14,this._shR.y+.12,this._shR.z+.46);else if(e.state===j.ROLL)this._tArmL.set(-.18,-.1,-.26),this._tArmR.set(.18,-.1,-.26);else if(e.state===j.AIR_DASH)this._tArmL.set(this._shL.x-.12,this._shL.y-.05,this._shL.z+.42),this._tArmR.set(this._shR.x+.02,this._shR.y+.1,this._shR.z-.54);else if(e.state===j.SWING&&A){let C=(this.L_UPPER_ARM+this.L_FOREARM)*.94;if(e.ropeHandSide>=0){hn.subVectors(A,this._shR);let D=hn.length();D>1e-4&&hn.multiplyScalar(Math.min(C,D)/D),this._tArmR.copy(this._shR).add(hn),this._tArmL.set(this._shL.x-.34,this._shL.y-.18+Math.sin(this.stridePhase)*.06,this._shL.z+.24)}else{hn.subVectors(A,this._shL);let D=hn.length();D>1e-4&&hn.multiplyScalar(Math.min(C,D)/D),this._tArmL.copy(this._shL).add(hn),this._tArmR.set(this._shR.x+.34,this._shR.y-.18+Math.sin(this.stridePhase)*.06,this._shR.z+.24)}}else if(M>.08)this._tArmL.set(this._shL.x-.06,this._shL.y-.34+Math.max(0,-_)*.18*M,this._shL.z+_*.34*M),this._tArmR.set(this._shR.x+.06,this._shR.y-.34+Math.max(0,_)*.18*M,this._shR.z-_*.34*M),e.state===j.WALL_RUN&&(e.wallSide>0?(this._tArmR.x+=.12,this._tArmL.x-=.18,this._tArmL.y+=.16):(this._tArmL.x-=.12,this._tArmR.x+=.18,this._tArmR.y+=.16));else if(e.state===j.GROUND){let C=Math.sin(this.stridePhase)*.025;this._tArmL.set(this._shL.x-.09-o*.25,this._shL.y-.48+C+o*.15,this._shL.z+.02-o*.2),this._tArmR.set(this._shR.x+.09+o*.25,this._shR.y-.48+C+o*.15,this._shR.z+.02-o*.2)}else{let C=Math.max(-1,Math.min(1,e.vy/16));this._tArmL.set(this._shL.x-.28,this._shL.y-.16+C*.22,this._shL.z+.12),this._tArmR.set(this._shR.x+.28,this._shR.y-.16+C*.22,this._shR.z-.12)}this._pole.set(-.45,-.35,.85),ao(this._shL.x,this._shL.y,this._shL.z,this._tArmL.x,this._tArmL.y,this._tArmL.z,this._pole.x,this._pole.y,this._pole.z,this.L_UPPER_ARM,this.L_FOREARM,this._mid,this._end),un(this.armL.upper,this._shL,this._mid),un(this.armL.fore,this._mid,this._end),this.armL.elbow.position.copy(this._mid),this.armL.hand.position.copy(this._end);let S=sg.copy(this._end);this._pole.set(.45,-.35,.85),ao(this._shR.x,this._shR.y,this._shR.z,this._tArmR.x,this._tArmR.y,this._tArmR.z,this._pole.x,this._pole.y,this._pole.z,this.L_UPPER_ARM,this.L_FOREARM,this._mid,this._end),un(this.armR.upper,this._shR,this._mid),un(this.armR.fore,this._mid,this._end),this.armR.elbow.position.copy(this._mid),this.armR.hand.position.copy(this._end);let I=e.ropeHandSide>=0?this._end:S;this.handWorldPos.copy(I).applyMatrix4(this.bodyRoot.matrixWorld);let w=-rt.PLAYER_HALF_H+.08;if(e.state===j.GROUND)if(M>.08){let C=Math.sin(this.stridePhase),D=Math.sin(this.stridePhase+Math.PI),N=Math.max(0,Math.cos(this.stridePhase))*.28*M,k=Math.max(0,Math.cos(this.stridePhase+Math.PI))*.28*M,z=.42*M;this._tLegL.set(-.12,w+N,-C*z),this._tLegR.set(.12,w+k,-D*z)}else{let C=.13+o*.08;this._tLegL.set(-C,w,-.04-o*.06),this._tLegR.set(C,w,.04+o*.06)}else if(e.state===j.WALL_RUN){let C=Math.sin(this.stridePhase),D=Math.sin(this.stridePhase+Math.PI),N=e.wallSide*.24;this._tLegL.set(-.1+N,-.58+Math.max(0,Math.cos(this.stridePhase))*.26,-C*.42),this._tLegR.set(.1+N,-.58+Math.max(0,Math.cos(this.stridePhase+Math.PI))*.26,-D*.42)}else if(e.state===j.SWING){let C=Math.max(-1,Math.min(1,e.vy/18)),D=.22+Math.max(0,C)*.22;this._tLegL.set(-.14,-.52+D,-.26-C*.12),this._tLegR.set(.16,-.76+D*.35,.28-C*.16)}else if(e.state===j.DIVE){let C=Math.sin(this.stridePhase*4.5)*.05;this._tLegL.set(-.1,.36+C,.68),this._tLegR.set(.1,.36-C,.72)}else if(e.state===j.ROLL)this._tLegL.set(-.14,-.26,-.22),this._tLegR.set(.14,-.26,-.22);else if(e.state===j.AIR_DASH)this._tLegL.set(-.14,-.42,-.28),this._tLegR.set(.14,-.68,.44);else{let C=Math.max(0,Math.min(.28,-e.vy*.01));this._tLegL.set(-.14,-.62+C,-.18),this._tLegR.set(.14,-.74+C*.5,.2)}let R=e.state===j.DIVE?-.35:-1,P=e.state===j.DIVE?-.9:.15;this._pole.set(-.15,P,R),ao(this._hipL.x,this._hipL.y,this._hipL.z,this._tLegL.x,this._tLegL.y,this._tLegL.z,this._pole.x,this._pole.y,this._pole.z,this.L_THIGH,this.L_SHIN,this._mid,this._end),un(this.legL.thigh,this._hipL,this._mid),un(this.legL.shin,this._mid,this._end),this.legL.knee.position.copy(this._mid),this.legL.foot.position.copy(this._end),this.legL.foot.rotation.set(e.state===j.GROUND?0:.35,0,0),this._pole.set(.15,P,R),ao(this._hipR.x,this._hipR.y,this._hipR.z,this._tLegR.x,this._tLegR.y,this._tLegR.z,this._pole.x,this._pole.y,this._pole.z,this.L_THIGH,this.L_SHIN,this._mid,this._end),un(this.legR.thigh,this._hipR,this._mid),un(this.legR.shin,this._mid,this._end),this.legR.knee.position.copy(this._mid),this.legR.foot.position.copy(this._end),this.legR.foot.rotation.set(e.state===j.GROUND?0:.25,0,0),this.scarfMesh&&this._updateScarf(i,e)}_localFromNode(t,e,i,s,r){r.set(e,i,s).applyMatrix4(t.matrixWorld).applyMatrix4(ql)}_updateScarf(t,e){if(Rn.set(0,.45,.1).applyMatrix4(this.torsoGroup.matrixWorld),this.scarfNodes[0].distanceToSquared(Rn)>25)for(let d=0;d<this.scarfCount;d++)this.scarfNodes[d].copy(Rn).addScaledVector(su,-d*.05),this.scarfPrev[d].copy(this.scarfNodes[d]);this.scarfNodes[0].copy(Rn),this.scarfPrev[0].copy(Rn);let i=e.speed,s=performance.now()*.015,r=.9,a=-e.vx*.65+Math.sin(s)*(1.2+i*.14),o=-e.vy*.55-4.5+Math.cos(s*1.3)*(.8+i*.08),l=-e.vz*.65+Math.cos(s*.9)*(1.2+i*.14);for(let d=1;d<this.scarfCount;d++){let p=this.scarfNodes[d],g=this.scarfPrev[d],x=(p.x-g.x)*r,m=(p.y-g.y)*r,f=(p.z-g.z)*r;g.copy(p);let v=Math.sin(s*1.7-d*.95)*(.015+Math.min(.06,i*.0012));p.x+=x+a*t*t*16+v,p.y+=m+o*t*t*16,p.z+=f+l*t*t*16+v}for(let d=0;d<4;d++){this.scarfNodes[0].copy(Rn);for(let p=1;p<this.scarfCount;p++){let g=this.scarfNodes[p-1],x=this.scarfNodes[p];Cn.subVectors(x,g);let m=Cn.length()||1e-4,f=(m-this.scarfSegLen)/m;x.addScaledVector(Cn,-f)}}let c=this.scarfGeo.attributes.position.array,h=Math.cos(e.facingYaw),u=-Math.sin(e.facingYaw);for(let d=0;d<this.scarfCount;d++){let p=this.scarfNodes[d],g=.105*(1-d/(this.scarfCount-1)*.45),x=d*6;c[x]=p.x-h*g,c[x+1]=p.y,c[x+2]=p.z-u*g,c[x+3]=p.x+h*g,c[x+4]=p.y,c[x+5]=p.z+u*g}this.scarfGeo.attributes.position.needsUpdate=!0,this.scarfGeo.computeVertexNormals()}}});function rg(n){let e=document.createElement("canvas");e.width=512,e.height=512;let i=e.getContext("2d"),s=new fi(n.length*9973+42);if(n==="glass"){let a=i.createLinearGradient(0,0,0,512);a.addColorStop(0,"#88b8d6"),a.addColorStop(.5,"#6a9ab8"),a.addColorStop(1,"#5884a0"),i.fillStyle=a,i.fillRect(0,0,512,512);let o=8,l=8,c=512/o,h=512/l;for(let u=0;u<l;u++){for(let d=0;d<o;d++){let p=s.next();p>.72?i.fillStyle=p>.9?"rgba(255, 232, 180, 0.92)":"rgba(205, 238, 255, 0.78)":p>.35?i.fillStyle="rgba(138, 186, 218, 0.72)":i.fillStyle="rgba(54, 86, 112, 0.78)",i.fillRect(d*c+5,u*h+9,c-10,h-18),i.fillStyle="rgba(255, 255, 255, 0.14)",i.fillRect(d*c+5,u*h+9,c-10,(h-18)*.38)}i.fillStyle="#3c556a",i.fillRect(0,u*h,512,8),i.fillStyle="rgba(230, 245, 255, 0.28)",i.fillRect(0,u*h+8,512,2)}i.fillStyle="#445e74";for(let u=0;u<o;u++)i.fillRect(u*c,0,4,512)}else if(n==="concrete"){i.fillStyle="#aba49c",i.fillRect(0,0,512,512);for(let h=0;h<900;h++)i.fillStyle=s.chance(.5)?"rgba(0,0,0,0.045)":"rgba(255,255,255,0.05)",i.fillRect(s.range(0,512),s.range(0,512),s.range(4,24),s.range(2,10));let a=6,o=6,l=512/a,c=512/o;for(let h=0;h<o;h++){i.fillStyle="#7e7871",i.fillRect(0,h*c,512,10);for(let u=0;u<a;u++)i.fillStyle=s.chance(.22)?"#d6a46c":"#2a333c",i.fillRect(u*l+12,h*c+18,l-24,c-30),i.strokeStyle="#5c5852",i.lineWidth=3,i.strokeRect(u*l+12,h*c+18,l-24,c-30)}}else if(n==="midtown"){i.fillStyle="#c8b8a4",i.fillRect(0,0,512,512);let a=8,o=8,l=512/a,c=512/o;for(let h=0;h<o;h++){i.fillStyle="#9e8e7b",i.fillRect(0,h*c,512,7);for(let u=0;u<a;u++){let d=s.next();i.fillStyle=d>.78?"#ffd69a":d>.35?"#485d70":"#283542",i.fillRect(u*l+8,h*c+12,l-16,c-22),i.fillStyle="#dfd2c2",i.fillRect(u*l+4,h*c+c-10,l-8,5)}}}else if(n==="warehouse"){i.fillStyle="#8b959e",i.fillRect(0,0,512,512);for(let a=0;a<512;a+=8)i.fillStyle=a%16===0?"rgba(255,255,255,0.09)":"rgba(0,0,0,0.09)",i.fillRect(a,0,4,512);i.fillStyle="#53606c",i.fillRect(0,0,512,18),i.fillRect(0,512*.5,512,14);for(let a=0;a<8;a++)i.fillStyle="#334857",i.fillRect(a*64+8,42,48,36),i.fillStyle="rgba(235, 215, 170, 0.35)",i.fillRect(a*64+10,44,44,14)}else if(n==="container"){i.fillStyle="#d4d4d4",i.fillRect(0,0,512,512);for(let a=0;a<512;a+=16)i.fillStyle="rgba(0,0,0,0.16)",i.fillRect(a,0,6,512),i.fillStyle="rgba(255,255,255,0.16)",i.fillRect(a+6,0,4,512);i.strokeStyle="rgba(0,0,0,0.35)",i.lineWidth=14,i.strokeRect(0,0,512,512)}else if(n==="crane"){i.fillStyle="#d8d8d8",i.fillRect(0,0,512,512),i.strokeStyle="#383838",i.lineWidth=18;let a=128;for(let o=0;o<512;o+=a)for(let l=0;l<512;l+=a)i.strokeRect(l,o,a,a),i.beginPath(),i.moveTo(l,o),i.lineTo(l+a,o+a),i.moveTo(l+a,o),i.lineTo(l,o+a),i.stroke()}else{i.fillStyle="#6c7680",i.fillRect(0,0,512,512),i.strokeStyle="rgba(255,255,255,0.08)",i.lineWidth=4;for(let a=0;a<512;a+=64)i.strokeRect(a,0,64,512),i.strokeRect(0,a,512,64)}let r=new Kn(e);return r.wrapS=Gi,r.wrapT=Gi,r.colorSpace=Ye,r.anisotropy=4,r}function ag(n,t=26,e=.45,i=.25){let s=rg(n),r=new Ee({map:s,roughness:e,metalness:i});return r.onBeforeCompile=a=>{a.uniforms.uTileScale={value:1/t},a.vertexShader=a.vertexShader.replace("#include <common>",`#include <common>
        varying vec3 vWorldPosUV;
        varying vec3 vWorldNormUV;`).replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
        vec4 wpUV = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpUV = instanceMatrix * wpUV;
        #endif
        wpUV = modelMatrix * wpUV;
        vWorldPosUV = wpUV.xyz;
        vec3 wnUV = objectNormal;
        #ifdef USE_INSTANCING
          wnUV = mat3(instanceMatrix) * wnUV;
        #endif
        vWorldNormUV = normalize(mat3(modelMatrix) * wnUV);`),a.fragmentShader=a.fragmentShader.replace("#include <common>",`#include <common>
        uniform float uTileScale;
        varying vec3 vWorldPosUV;
        varying vec3 vWorldNormUV;`).replace("#include <map_fragment>",`#ifdef USE_MAP
          vec3 an = abs(vWorldNormUV);
          vec2 boxUV;
          float isRoof = step(0.7, an.y);
          if (an.x > an.z && an.x > an.y) {
            boxUV = vec2(vWorldPosUV.z, vWorldPosUV.y) * uTileScale;
          } else if (an.z >= an.x && an.z > an.y) {
            boxUV = vec2(vWorldPosUV.x, vWorldPosUV.y) * uTileScale;
          } else {
            boxUV = vec2(vWorldPosUV.x, vWorldPosUV.z) * (uTileScale * 0.5);
          }
          vec4 sampledDiffuseColor = texture2D(map, boxUV);
          // Give rooftops a clean architectural gravel/concrete tone instead of glass windows
          if (isRoof > 0.5) {
            sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb * 0.65, vec3(0.46, 0.49, 0.52), 0.72);
          }
          diffuseColor *= sampledDiffuseColor;
        #endif`)},r}function og(){let t=document.createElement("canvas");t.width=512,t.height=512;let e=t.getContext("2d");e.fillStyle="#2d333c",e.fillRect(0,0,512,512);let i=new fi(777);for(let r=0;r<2400;r++)e.fillStyle=i.chance(.5)?"rgba(255,255,255,0.03)":"rgba(0,0,0,0.06)",e.fillRect(i.range(0,512),i.range(0,512),3,3);let s=new Kn(t);return s.wrapS=Gi,s.wrapT=Gi,s.repeat.set(60,60),s.colorSpace=Ye,s}var oo,au=He(()=>{so();ti();er();ru();oo=class{constructor(t,e){this.container=t,this.city=e,this.renderer=new eo({antialias:!0,powerPreference:"high-performance"}),this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5)),this.renderer.setSize(t.clientWidth||window.innerWidth,t.clientHeight||window.innerHeight),this.renderer.shadowMap.enabled=!0,this.renderer.shadowMap.type=ha,this.renderer.toneMapping=Bs,this.renderer.toneMappingExposure=1.12,t.appendChild(this.renderer.domElement),this.scene=new $n,this.scene.background=new zt(9356776),this.scene.fog=new ys(13230062,58e-5),this._buildSkyAndLighting(),this._buildGroundAndHarbor(),this._buildCityBuildings(),this._buildTraffic(),this._buildClouds(),this._buildPlayerAndFX(),this._buildGhost(),this._buildCourseMarkers(),this._dummy=new Re,this._v1=new O,this._v2=new O,this._dir=new O,this._up=new O(0,1,0),this._q=new qe,this._time=0}resize(t,e){this.renderer.setSize(t,e)}_buildSkyAndLighting(){let t=new nn(2200,32,20),e=new hi({side:Be,depthWrite:!1,uniforms:{uSunDir:{value:new O(.58,.42,-.7).normalize()},uZenith:{value:new zt(2056877)},uHorizon:{value:new zt(14412533)},uWarmGlow:{value:new zt(16760442)}},vertexShader:`
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,fragmentShader:`
        uniform vec3 uSunDir;
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uWarmGlow;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.52));
          float sunDot = max(dot(d, uSunDir), 0.0);
          col += uWarmGlow * pow(sunDot, 7.0) * 0.45;
          col += vec3(1.0, 0.96, 0.86) * smoothstep(0.9965, 0.9992, sunDot) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `});this.skyDome=new Gt(t,e),this.scene.add(this.skyDome);let i=new Ds(14676735,7044238,1.25);this.scene.add(i);try{let r=new ss(this.renderer),a=new $n;a.add(this.skyDome.clone());let o=r.fromScene(a,.04);this.scene.environment=o.texture,r.dispose()}catch{}this.sunLight=new Fs(16774108,2.35),this.sunLight.castShadow=!0,this.sunLight.shadow.mapSize.set(1024,1024),this.sunLight.shadow.camera.near=20,this.sunLight.shadow.camera.far=420;let s=110;this.sunLight.shadow.camera.left=-s,this.sunLight.shadow.camera.right=s,this.sunLight.shadow.camera.top=s,this.sunLight.shadow.camera.bottom=-s,this.sunLight.shadow.bias=-5e-4,this.scene.add(this.sunLight),this.scene.add(this.sunLight.target),this._sunDir=new O(.58,.42,-.7).normalize()}_buildGroundAndHarbor(){let t=Ve.HALF_SIZE*2,e=Ve.HARBOR_WATER_Z+Ve.HALF_SIZE,i=new Ee({map:og(),roughness:.88,metalness:.05}),s=new Gt(new Wi(t+160,e),i);s.rotation.x=-Math.PI*.5,s.position.set(0,0,(-Ve.HALF_SIZE+Ve.HARBOR_WATER_Z)*.5),s.receiveShadow=!0,this.scene.add(s);let r=new Oe({color:15259019,transparent:!0,opacity:.55}),a=new Wi(1,1),o=this.city.roadsX.length+this.city.roadsZ.length,l=new Ii(a,r,o),c=new Re,h=0;for(let g of this.city.roadsX)c.position.set(0,.04,g.center),c.rotation.set(-Math.PI*.5,0,0),c.scale.set(t,.42,1),c.updateMatrix(),l.setMatrixAt(h++,c.matrix);for(let g of this.city.roadsZ)c.position.set(g.center,.04,(-Ve.HALF_SIZE+Ve.HARBOR_WATER_Z)*.5),c.rotation.set(-Math.PI*.5,0,0),c.scale.set(.42,e,1),c.updateMatrix(),l.setMatrixAt(h++,c.matrix);l.instanceMatrix.needsUpdate=!0,this.scene.add(l);let u=new Ee({color:7306098,roughness:.85});if(this.city.plazas.length>0){let g=new Ce(1,.25,1),x=new Ii(g,u,this.city.plazas.length);x.receiveShadow=!0;for(let m=0;m<this.city.plazas.length;m++){let f=this.city.plazas[m];c.position.set((f.minX+f.maxX)*.5,.08,(f.minZ+f.maxZ)*.5),c.rotation.set(0,0,0),c.scale.set(f.maxX-f.minX,1,f.maxZ-f.minZ),c.updateMatrix(),x.setMatrixAt(m,c.matrix)}x.instanceMatrix.needsUpdate=!0,this.scene.add(x)}let d=new Ee({color:8159880,roughness:.8});for(let g of this.city.piers){let x=new Gt(new Ce(g.maxX-g.minX,2.2,g.maxZ-g.minZ),d);x.position.set((g.minX+g.maxX)*.5,-1.05,(g.minZ+g.maxZ)*.5),x.receiveShadow=!0,this.scene.add(x)}let p=new Ee({color:1466506,emissive:534590,roughness:.18,metalness:.55});this.waterMesh=new Gt(new Wi(4200,1400),p),this.waterMesh.rotation.x=-Math.PI*.5,this.waterMesh.position.set(0,-.35,Ve.HARBOR_WATER_Z+700),this.waterMesh.receiveShadow=!0,this.scene.add(this.waterMesh)}_buildCityBuildings(){let t={glass:{tile:26,rough:.22,metal:.36},concrete:{tile:24,rough:.78,metal:.08},midtown:{tile:22,rough:.65,metal:.1},warehouse:{tile:20,rough:.62,metal:.24},container:{tile:14,rough:.52,metal:.28},crane:{tile:12,rough:.45,metal:.42},cap:{tile:16,rough:.72,metal:.2}},e={};for(let a of Object.keys(t))e[a]=[];for(let a of this.city.buildings){let o=e[a.style]?a.style:"concrete";e[o].push(a)}let i=new Ce(1,1,1),s=new Re,r=new zt;for(let[a,o]of Object.entries(e)){if(o.length===0)continue;let l=t[a],c=ag(a,l.tile,l.rough,l.metal),h=new Ii(i,c,o.length);h.castShadow=!0,h.receiveShadow=!0;for(let u=0;u<o.length;u++){let d=o[u];s.position.set(d.cx,d.cy,d.cz),s.rotation.set(0,0,0),s.scale.set(d.w,d.h,d.d),s.updateMatrix(),h.setMatrixAt(u,s.matrix),r.setHex(d.tint),h.setColorAt(u,r)}h.instanceMatrix.needsUpdate=!0,h.instanceColor&&(h.instanceColor.needsUpdate=!0),this.scene.add(h)}}_buildTraffic(){let t=new fi(this.city.seed^5351875),e=this.city.trafficLanes,i=[15922423,2831942,13121325,2911400,15251747,8030099,2981223,14183212];this.cars=[];let s=Math.max(2,Math.floor(340/Math.max(1,e.length)));for(let h=0;h<e.length;h++){let u=e[h],d=u.max-u.min;for(let p=0;p<s;p++){let g=u.min+(p+t.range(.1,.85))/s*d;this.cars.push({lane:u,pos:g,speed:u.speed*t.range(.85,1.18),color:t.pick(i),length:t.range(4.1,5.4)})}}let r=new Ce(2,1.35,4.4),a=new Ee({roughness:.35,metalness:.45});this.carMesh=new Ii(r,a,this.cars.length),this.carMesh.castShadow=!1,this.carMesh.receiveShadow=!0;let o=new Ce(1.75,.38,4.52),l=new Oe({color:16771238});this.carLampMesh=new Ii(o,l,this.cars.length);let c=new zt;for(let h=0;h<this.cars.length;h++)c.setHex(this.cars[h].color),this.carMesh.setColorAt(h,c);this.carMesh.instanceColor&&(this.carMesh.instanceColor.needsUpdate=!0),this.scene.add(this.carMesh),this.scene.add(this.carLampMesh)}_buildClouds(){let t=new fi(this.city.seed^39217),e=48,i=new Ce(1,1,1),s=new Oe({color:16777215,transparent:!0,opacity:.45,depthWrite:!1});this.clouds=[],this.cloudMesh=new Ii(i,s,e);let r=new Re;for(let a=0;a<e;a++){let o={x:t.range(-1600,1600),y:t.range(310,460),z:t.range(-1600,1600),sx:t.range(85,220),sy:t.range(12,24),sz:t.range(45,115),spd:t.range(3.5,8.5)};this.clouds.push(o),r.position.set(o.x,o.y,o.z),r.scale.set(o.sx,o.sy,o.sz),r.updateMatrix(),this.cloudMesh.setMatrixAt(a,r.matrix)}this.cloudMesh.instanceMatrix.needsUpdate=!0,this.scene.add(this.cloudMesh)}_buildPlayerAndFX(){this.character=new Ks({isGhost:!1}),this.scene.add(this.character.group);let t=this.character.getScarfMesh();t&&this.scene.add(t),this.ropeSegPool=[];let e=new ci(.032,.032,1,6,1,!0),i=new Ee({color:16054783,emissive:3725823,emissiveIntensity:.75,roughness:.2});for(let u=0;u<10;u++){let d=new Gt(e,i);d.visible=!1,d.frustumCulled=!1,this.scene.add(d),this.ropeSegPool.push(d)}let s=new Cs(.24,0),r=new Oe({color:5436159});this.anchorBeads=[];for(let u=0;u<10;u++){let d=new Gt(s,r);d.visible=!1,this.scene.add(d),this.anchorBeads.push(d)}this.targetMarker=new Ue;let a=new Is(.42,.58,4),o=new Oe({color:6091519,transparent:!0,opacity:.85,side:ze,depthTest:!1}),l=new Gt(new Qn(.14,10),new Oe({color:16777215,transparent:!0,opacity:.9,side:ze,depthTest:!1})),c=new Gt(a,o);this.targetMarker.add(c,l),this.targetMarker.renderOrder=10,this.targetMarker.visible=!1,this.scene.add(this.targetMarker);let h=new Sn(.95,.055,8,24);this.dashRingMat=new Oe({color:8320767,transparent:!0,opacity:0,depthWrite:!1}),this.dashRing=new Gt(h,this.dashRingMat),this.dashRing.visible=!1,this.scene.add(this.dashRing),this.dashFxTimer=0}_buildGhost(){this.ghostChar=new Ks({isGhost:!0}),this.ghostChar.group.visible=!1,this.scene.add(this.ghostChar.group);let t=new ci(.028,.028,1,5,1,!0),e=new Oe({color:4583679,transparent:!0,opacity:.52,depthWrite:!1});this.ghostRope=new Gt(t,e),this.ghostRope.visible=!1,this.ghostRope.frustumCulled=!1,this.scene.add(this.ghostRope)}_buildCourseMarkers(){this.checkpointGroup=new Ue,this.scene.add(this.checkpointGroup);let t=new Sn(7.2,.42,10,32);this.activeRingMat=new Oe({color:3866568,transparent:!0,opacity:.9}),this.activeRing=new Gt(t,this.activeRingMat),this.activeRing.visible=!1,this.checkpointGroup.add(this.activeRing),this.activeRingInner=new Gt(new Qn(6.8,28),new Oe({color:2287792,transparent:!0,opacity:.14,side:ze,depthWrite:!1})),this.activeRing.add(this.activeRingInner),this.nextRing=new Gt(new Sn(6.5,.24,8,24),new Oe({color:16762967,transparent:!0,opacity:.42})),this.nextRing.visible=!1,this.checkpointGroup.add(this.nextRing),this.beaconBeam=new Gt(new ci(.35,1.6,260,8,1,!0),new Oe({color:3866568,transparent:!0,opacity:.15,side:ze,depthWrite:!1})),this.beaconBeam.visible=!1,this.checkpointGroup.add(this.beaconBeam)}triggerDashEffect(t){this.dashFxTimer=.34,this.dashRing.visible=!0,this.dashRing.position.set(t.x,t.y,t.z),this._dir.set(t.dashDirX,t.dashDirY,t.dashDirZ).normalize(),this.dashRing.lookAt(t.x+this._dir.x,t.y+this._dir.y,t.z+this._dir.z),this.dashRing.scale.setScalar(.6),this.dashRingMat.opacity=.9}update(t,e,i,s=null,r=null){let a=Math.min(Math.max(t,1e-4),.05);this._time+=a,this.character.update(a,e);let o=this.character.getRopeAttachWorldPos(this._v1);this.skyDome.position.set(e.x,0,e.z);let l=2,c=Math.round(e.x/l)*l,h=Math.round(e.z/l)*l;if(this.sunLight.target.position.set(c,0,h),this.sunLight.position.set(c+this._sunDir.x*240,this._sunDir.y*240,h+this._sunDir.z*240),this._updateRopeVisual(e,o),!e.ropeActive&&e.currentTarget){let u=e.currentTarget;this.targetMarker.visible=!0,this.targetMarker.position.set(u.x,u.y,u.z),this.targetMarker.quaternion.copy(i.camera.quaternion);let d=Math.hypot(u.x-i.camera.position.x,u.y-i.camera.position.y,u.z-i.camera.position.z),p=Math.max(.8,Math.min(3.4,d*.028));this.targetMarker.scale.setScalar(p),this.targetMarker.children[0].rotation.z=this._time*1.4}else this.targetMarker.visible=!1;if(this.dashFxTimer>0){this.dashFxTimer-=a;let u=1-Math.max(0,this.dashFxTimer/.34);this.dashRing.scale.setScalar(.6+u*3.8),this.dashRingMat.opacity=(1-u)*.85,this.dashFxTimer<=0&&(this.dashRing.visible=!1)}if(r)if(this.ghostChar.group.visible=!0,this.ghostChar.update(a,r),r.ropeActive&&r.pivot){let u=this.ghostChar.getRopeAttachWorldPos(this._v2);this._placeCylinderSegment(this.ghostRope,u.x,u.y,u.z,r.pivot.x,r.pivot.y,r.pivot.z),this.ghostRope.visible=!0}else this.ghostRope.visible=!1;else this.ghostChar.group.visible=!1,this.ghostRope.visible=!1;this._updateCourseMarkers(s),this._updateTraffic(a),this._updateClouds(a)}_placeCylinderSegment(t,e,i,s,r,a,o){let l=r-e,c=a-i,h=o-s,u=Math.hypot(l,c,h);if(u<1e-4){t.visible=!1;return}t.position.set((e+r)*.5,(i+a)*.5,(s+o)*.5),this._dir.set(l/u,c/u,h/u),this._q.setFromUnitVectors(this._up,this._dir),t.quaternion.copy(this._q),t.scale.set(1,u,1),t.visible=!0}_updateRopeVisual(t,e){for(let a=0;a<this.ropeSegPool.length;a++)this.ropeSegPool[a].visible=!1,this.anchorBeads[a].visible=!1;if(!t.ropeActive||t.ropeAnchors.length===0)return;let i=t.ropeAnchors;for(let a=0;a<i.length-1&&a<this.ropeSegPool.length-1;a++){let o=i[a],l=i[a+1];this._placeCylinderSegment(this.ropeSegPool[a],o.x,o.y,o.z,l.x,l.y,l.z)}let s=Math.min(i.length-1,this.ropeSegPool.length-1),r=i[i.length-1];this._placeCylinderSegment(this.ropeSegPool[s],r.x,r.y,r.z,e.x,e.y,e.z);for(let a=0;a<i.length&&a<this.anchorBeads.length;a++){let o=i[a],l=this.anchorBeads[a];l.position.set(o.x,o.y,o.z),l.rotation.y=this._time*3,l.scale.setScalar(a===0?1.25:.85),l.visible=!0}}_updateCourseMarkers(t){if(!t||!t.active||t.finished){this.activeRing.visible=!1,this.nextRing.visible=!1,this.beaconBeam.visible=!1;return}let e=t.checkpoints,i=t.currentIndex,s=e[i];if(!s)return;this.activeRing.visible=!0,this.activeRing.position.set(s.x,s.y,s.z),this.activeRing.rotation.set(0,s.yaw||0,this._time*.9);let r=1+Math.sin(this._time*5)*.045;this.activeRing.scale.setScalar(r),this.beaconBeam.visible=!0,this.beaconBeam.position.set(s.x,s.y+85,s.z);let a=e[i+1];a?(this.nextRing.visible=!0,this.nextRing.position.set(a.x,a.y,a.z),this.nextRing.rotation.set(0,a.yaw||0,-this._time*.5)):this.nextRing.visible=!1}_updateTraffic(t){let e=this._dummy;for(let i=0;i<this.cars.length;i++){let s=this.cars[i],r=s.lane;s.pos+=r.dir*s.speed*t,s.pos>r.max?s.pos=r.min+(s.pos-r.max):s.pos<r.min&&(s.pos=r.max-(r.min-s.pos)),r.axis==="x"?(e.position.set(s.pos,.72,r.coord),e.rotation.set(0,r.dir>0?Math.PI*.5:-Math.PI*.5,0)):(e.position.set(r.coord,.72,s.pos),e.rotation.set(0,r.dir>0?0:Math.PI,0)),e.scale.set(1,1,1),e.updateMatrix(),this.carMesh.setMatrixAt(i,e.matrix),this.carLampMesh.setMatrixAt(i,e.matrix)}this.carMesh.instanceMatrix.needsUpdate=!0,this.carLampMesh.instanceMatrix.needsUpdate=!0}_updateClouds(t){let e=this._dummy;for(let i=0;i<this.clouds.length;i++){let s=this.clouds[i];s.x+=s.spd*t,s.x>1600&&(s.x=-1600),e.position.set(s.x,s.y,s.z),e.rotation.set(0,0,0),e.scale.set(s.sx,s.sy,s.sz),e.updateMatrix(),this.cloudMesh.setMatrixAt(i,e.matrix)}this.cloudMesh.instanceMatrix.needsUpdate=!0}render(t){this.renderer.render(this.scene,t)}}});var lo,ou=He(()=>{ti();lo=class{constructor(){this.ctx=null,this.muted=!1,this.initialized=!1,this.master=null,this.windLowGain=null,this.windLowFilter=null,this.windHighGain=null,this.windHighFilter=null,this.windPanner=null,this.reelGain=null,this.reelOsc=null,this.noiseBuffer=null}unlock(){if(this.initialized){this.ctx&&this.ctx.state==="suspended"&&this.ctx.resume().catch(()=>{});return}let t=window.AudioContext||window.webkitAudioContext;if(t)try{this.ctx=new t,this.master=this.ctx.createGain(),this.master.gain.value=this.muted?0:.72,this.master.connect(this.ctx.destination);let e=this.ctx.sampleRate,i=e*3;this.noiseBuffer=this.ctx.createBuffer(2,i,e);for(let o=0;o<2;o++){let l=this.noiseBuffer.getChannelData(o),c=0,h=0,u=0,d=0,p=0,g=0,x=0;for(let m=0;m<i;m++){let f=Math.random()*2-1;c=.99886*c+f*.0555179,h=.99332*h+f*.0750759,u=.969*u+f*.153852,d=.8665*d+f*.3104856,p=.55*p+f*.5329522,g=-.7616*g-f*.016898;let v=(c+h+u+d+p+g+x+f*.5362)*.11;x=f*.115926,l[m]=Math.max(-1,Math.min(1,v*.75+f*.25))}}let s=this.ctx.createBufferSource();s.buffer=this.noiseBuffer,s.loop=!0,this.windLowFilter=this.ctx.createBiquadFilter(),this.windLowFilter.type="lowpass",this.windLowFilter.frequency.value=160,this.windLowFilter.Q.value=1.2,this.windLowGain=this.ctx.createGain(),this.windLowGain.gain.value=.02;let r=this.ctx.createBufferSource();r.buffer=this.noiseBuffer,r.loop=!0,r.playbackRate.value=1.08,this.windHighFilter=this.ctx.createBiquadFilter(),this.windHighFilter.type="bandpass",this.windHighFilter.frequency.value=480,this.windHighFilter.Q.value=2.6,this.windHighGain=this.ctx.createGain(),this.windHighGain.gain.value=.005,this.windPanner=this.ctx.createStereoPanner?this.ctx.createStereoPanner():null,this.windPanner?(s.connect(this.windLowFilter).connect(this.windLowGain).connect(this.windPanner),r.connect(this.windHighFilter).connect(this.windHighGain).connect(this.windPanner),this.windPanner.connect(this.master)):(s.connect(this.windLowFilter).connect(this.windLowGain).connect(this.master),r.connect(this.windHighFilter).connect(this.windHighGain).connect(this.master)),s.start(),r.start(),this.reelOsc=this.ctx.createOscillator(),this.reelOsc.type="triangle",this.reelOsc.frequency.value=140;let a=this.ctx.createBiquadFilter();a.type="bandpass",a.frequency.value=420,a.Q.value=2.2,this.reelGain=this.ctx.createGain(),this.reelGain.gain.value=0,this.reelOsc.connect(a).connect(this.reelGain).connect(this.master),this.reelOsc.start(),this.initialized=!0}catch{}}toggleMute(){return this.muted=!this.muted,this.master&&this.ctx&&this.master.gain.setTargetAtTime(this.muted?0:.72,this.ctx.currentTime,.03),this.muted}update(t,e=0){if(!this.initialized||!this.ctx||this.ctx.state!=="running")return;let i=this.ctx.currentTime,s=t.speed,r=Math.min(1.4,s/48),a=Math.min(1,Math.max(0,t.y/140)),o=t.state===j.DIVE?1:0,l=110+r*460+o*240,c=Math.min(.62,.025+a*.04+Math.pow(r,1.35)*.36+o*.14),h=380+r*1650+o*680,u=1.8+r*3.8+o*2.2,d=Math.min(.32,.004+Math.pow(Math.max(0,r-.14),1.65)*.21+o*.09);if(this.windLowFilter.frequency.setTargetAtTime(l,i,.06),this.windLowGain.gain.setTargetAtTime(c,i,.06),this.windHighFilter.frequency.setTargetAtTime(h,i,.05),this.windHighFilter.Q.setTargetAtTime(u,i,.08),this.windHighGain.gain.setTargetAtTime(d,i,.06),this.windPanner&&this.windPanner.pan.setTargetAtTime(Math.max(-.45,Math.min(.45,e*2.4)),i,.08),t.ropeActive&&t.ropeTaut){let p=Math.min(1,t.tension/65),g=t.reeling?.11:p*.045,x=t.reeling?240+s*5.2:105+p*130;this.reelGain.gain.setTargetAtTime(g,i,.04),this.reelOsc.frequency.setTargetAtTime(x,i,.04)}else this.reelGain.gain.setTargetAtTime(0,i,.05)}handleEvent(t){if(!(!this.initialized||!this.ctx||this.ctx.state!=="running"||this.muted))switch(t.type){case"grappleAttach":this._playGrappleLatch();break;case"grappleMiss":this._playDryClick();break;case"grappleRelease":this._playWhoosh(.14,520,260,.12);break;case"swingLaunch":this._playWhoosh(.22,340,1180,.24);break;case"ropeWrap":this._playWrapTwang();break;case"airDash":this._playAirDash();break;case"wallKick":this._playWallKick();break;case"wallRunStart":this._playStep(!0);break;case"diveStart":this._playWhoosh(.22,950,280,.18);break;case"rollStart":this._playRoll();break;case"land":this._playLand(t.impact||6);break;case"jump":this._playJump();break;case"checkpoint":this._playCheckpoint(t.index||0);break;case"courseFinish":this._playFinish();break}}playFootstep(t=!1){!this.initialized||!this.ctx||this.ctx.state!=="running"||this.muted||this._playStep(t)}_playGrappleLatch(){let t=this.ctx.currentTime,e=this.ctx.createOscillator(),i=this.ctx.createGain();e.type="sawtooth",e.frequency.setValueAtTime(620,t),e.frequency.exponentialRampToValueAtTime(1650,t+.055),e.frequency.exponentialRampToValueAtTime(220,t+.11),i.gain.setValueAtTime(.16,t),i.gain.exponentialRampToValueAtTime(.001,t+.13);let s=this.ctx.createBiquadFilter();s.type="bandpass",s.frequency.value=1400,e.connect(s).connect(i).connect(this.master),e.start(t),e.stop(t+.14);let r=this.ctx.createOscillator(),a=this.ctx.createGain();r.type="triangle",r.frequency.setValueAtTime(2100,t+.045),r.frequency.exponentialRampToValueAtTime(880,t+.13),a.gain.setValueAtTime(.14,t+.045),a.gain.exponentialRampToValueAtTime(.001,t+.14),r.connect(a).connect(this.master),r.start(t+.045),r.stop(t+.15)}_playDryClick(){let t=this.ctx.currentTime,e=this.ctx.createOscillator(),i=this.ctx.createGain();e.type="square",e.frequency.setValueAtTime(320,t),e.frequency.exponentialRampToValueAtTime(140,t+.04),i.gain.setValueAtTime(.06,t),i.gain.exponentialRampToValueAtTime(.001,t+.045),e.connect(i).connect(this.master),e.start(t),e.stop(t+.05)}_playWrapTwang(){let t=this.ctx.currentTime,e=this.ctx.createOscillator(),i=this.ctx.createGain();e.type="triangle",e.frequency.setValueAtTime(480,t),e.frequency.exponentialRampToValueAtTime(920,t+.09),i.gain.setValueAtTime(.13,t),i.gain.exponentialRampToValueAtTime(.001,t+.11),e.connect(i).connect(this.master),e.start(t),e.stop(t+.12)}_playWhoosh(t,e,i,s){if(!this.noiseBuffer)return;let r=this.ctx.currentTime,a=this.ctx.createBufferSource();a.buffer=this.noiseBuffer;let o=this.ctx.createBiquadFilter();o.type="bandpass",o.Q.value=1.6,o.frequency.setValueAtTime(e,r),o.frequency.exponentialRampToValueAtTime(i,r+t);let l=this.ctx.createGain();l.gain.setValueAtTime(.001,r),l.gain.linearRampToValueAtTime(s,r+t*.25),l.gain.exponentialRampToValueAtTime(.001,r+t),a.connect(o).connect(l).connect(this.master),a.start(r,Math.random()*1.5,t+.05)}_playAirDash(){this._playWhoosh(.24,1800,320,.32);let t=this.ctx.currentTime,e=this.ctx.createOscillator(),i=this.ctx.createGain();e.type="sine",e.frequency.setValueAtTime(190,t),e.frequency.exponentialRampToValueAtTime(52,t+.18),i.gain.setValueAtTime(.26,t),i.gain.exponentialRampToValueAtTime(.001,t+.2),e.connect(i).connect(this.master),e.start(t),e.stop(t+.21)}_playWallKick(){let t=this.ctx.currentTime,e=this.ctx.createOscillator(),i=this.ctx.createGain();e.type="sine",e.frequency.setValueAtTime(165,t),e.frequency.exponentialRampToValueAtTime(58,t+.12),i.gain.setValueAtTime(.24,t),i.gain.exponentialRampToValueAtTime(.001,t+.13),e.connect(i).connect(this.master),e.start(t),e.stop(t+.14),this._playWhoosh(.14,700,1400,.14)}_playStep(t){let e=this.ctx.currentTime,i=this.ctx.createOscillator(),s=this.ctx.createGain();i.type="triangle",i.frequency.setValueAtTime(t?220:140,e),i.frequency.exponentialRampToValueAtTime(60,e+.055),s.gain.setValueAtTime(t?.08:.06,e),s.gain.exponentialRampToValueAtTime(.001,e+.06),i.connect(s).connect(this.master),i.start(e),i.stop(e+.065)}_playLand(t){let e=this.ctx.currentTime,i=Math.min(.28,.06+t*.012),s=this.ctx.createOscillator(),r=this.ctx.createGain();s.type="sine",s.frequency.setValueAtTime(115,e),s.frequency.exponentialRampToValueAtTime(38,e+.14),r.gain.setValueAtTime(i,e),r.gain.exponentialRampToValueAtTime(.001,e+.15),s.connect(r).connect(this.master),s.start(e),s.stop(e+.16)}_playRoll(){this._playLand(10),this._playWhoosh(.28,320,680,.18)}_playJump(){this._playWhoosh(.12,320,820,.11)}_playCheckpoint(t){let e=this.ctx.currentTime,i=523.25*Math.pow(1.06,t%12);[i,i*1.25].forEach((s,r)=>{let a=this.ctx.createOscillator(),o=this.ctx.createGain();a.type="sine",a.frequency.setValueAtTime(s,e+r*.055),o.gain.setValueAtTime(.14,e+r*.055),o.gain.exponentialRampToValueAtTime(.001,e+r*.055+.28),a.connect(o).connect(this.master),a.start(e+r*.055),a.stop(e+r*.055+.3)})}_playFinish(){let t=this.ctx.currentTime;[523.25,659.25,783.99,1046.5].forEach((e,i)=>{let s=this.ctx.createOscillator(),r=this.ctx.createGain();s.type="triangle",s.frequency.setValueAtTime(e,t+i*.08),r.gain.setValueAtTime(.16,t+i*.08),r.gain.exponentialRampToValueAtTime(.001,t+i*.08+.45),s.connect(r).connect(this.master),s.start(t+i*.08),s.stop(t+i*.08+.48)})}}});function lu(n){try{let t=window.localStorage.getItem(n);if(t!=null)return t}catch{}return cu.get(n)??null}function lg(n,t){cu.set(n,t);try{window.localStorage.setItem(n,t)}catch{}}function hu(n,t,e,i,s=18){let r=Math.max(s,e),a=[0,12,22,34,48],o=[0,.785,1.57,2.356,3.141,-2.356,-1.57,-.785];for(let h=0;h<a.length;h++){let u=a[h],d=u===0?1:o.length;for(let p=0;p<d;p++){let g=t+Math.cos(o[p])*u,x=i+Math.sin(o[p])*u;if(n.getBuildingPenetration(g,r,x,-8).depth===0)return{x:g,y:r,z:x}}}let l=n.getSupportHeightAt(t,i),c=Math.max(r,l+14);return{x:t,y:c,z:i}}function cg(n,t,e,i=26){let s=n.queryXZ(t-120,t+120,e-120,e+120),r=null,a=1/0;for(let o of s){if(o.w<12||o.d<12||o.maxY<i||n.getSupportHeightAt(o.cx,o.cz)>o.maxY+.2||n.getBuildingPenetration(o.cx,o.maxY+2.5,o.cz,-3.5).depth>0)continue;let l=Math.hypot(o.cx-t,o.cz-e);l<a&&(a=l,r=o)}return r?{x:r.cx,y:r.maxY+1.1,z:r.cz}:hu(n,t,i+6,e,i)}function hg(n){return[{id:"skyline",name:"\uCF54\uC2A4 1 \xB7 \uAE08\uC735\uAC00 \uC2A4\uCE74\uC774\uB77C\uC778",subtitle:"\uACE0\uCE35 \uBE4C\uB529 \uD611\uACE1 \uACE0\uC18D \uC2A4\uC719 \uCF54\uC2A4",startHint:[25,25,62],rawPoints:[[20,68,-110],[55,78,-245],[165,88,-320],[295,72,-230],[330,84,-80],[265,68,95],[155,80,225],[15,70,285],[-135,86,210],[-165,64,55]]},{id:"crane",name:"\uCF54\uC2A4 2 \xB7 \uC7AC\uAC1C\uBC1C \uD06C\uB808\uC778 \uC9C8\uC8FC",subtitle:"\uD06C\uB808\uC778 \uAEBE\uAE30\xB7\uBCBD \uB2EC\uB9AC\uAE30 \uD14C\uD06C\uB2C8\uCEEC \uCF54\uC2A4",startHint:[520,-220,48],rawPoints:[[625,62,-260],[745,74,-180],[835,56,-45],[770,78,110],[660,52,230],[565,68,355],[705,60,435],[865,72,340],[950,58,170],[910,68,-20]]},{id:"harbor",name:"\uCF54\uC2A4 3 \xB7 \uD56D\uB9CC \uACE0\uC18D \uAE09\uAC15\uD558",subtitle:"\uB2E4\uC6B4\uD0C0\uC6B4 \uAE09\uAC15\uD558 \u2192 \uD56D\uB9CC \uAC20\uD2B8\uB9AC \uC2AC\uB9C1\uC0F7",startHint:[20,420,88],rawPoints:[[25,58,555],[95,36,690],[215,42,825],[360,48,945],[465,46,1065],[285,38,1080],[65,44,1065],[-145,40,1055],[-365,46,1065],[-460,42,920]]}].map(e=>{let i=cg(n,e.startHint[0],e.startHint[1],e.startHint[2]),s=e.rawPoints.map(o=>hu(n,o[0],o[1],o[2],18));for(let o=0;o<s.length;o++){let l=o===0?i:s[o-1],c=s[o];c.yaw=Math.atan2(c.x-l.x,c.z-l.z)}let r=s[0],a=Math.atan2(-(r.x-i.x),-(r.z-i.z));return{id:e.id,name:e.name,subtitle:e.subtitle,start:i,startYaw:a,checkpoints:s}})}var cu,co,uu=He(()=>{ti();cu=new Map;co=class{constructor(t){this.city=t,this.courses=hg(t),this.active=!1,this.course=null,this.currentIndex=0,this.elapsed=0,this.finished=!1,this.finishTime=0,this.isNewRecord=!1,this.splitDelta=null,this.recording=[],this.recordAccum=0,this.splits=[],this.pbData=null,this.ghostPlayerProxy={x:0,y:0,z:0,vx:0,vy:0,vz:0,ax:0,ay:0,az:0,facingYaw:0,state:j.AIR,speed:0,landingImpact:0,wallSide:1,rollTimer:0,ropeActive:!1,ropeHandSide:1,pivot:null,getActivePivot(){return this.pivot}}}_storageKey(t){return`grapple_city_pb_v1_${this.city.seed}_${t}`}getBestTime(t){let e=lu(this._storageKey(t));if(!e)return null;try{let i=JSON.parse(e);return typeof i.bestTime=="number"?i.bestTime:null}catch{return null}}_loadPB(t){let e=lu(this._storageKey(t));if(!e)return null;try{let i=JSON.parse(e);if(i&&typeof i.bestTime=="number"&&Array.isArray(i.frames))return i}catch{}return null}_savePB(t,e){try{lg(this._storageKey(t),JSON.stringify(e))}catch{}}startFreeRoam(){this.active=!1,this.course=null,this.finished=!1,this.pbData=null,this.recording=[]}startCourse(t,e,i){let s=this.courses.find(r=>r.id===t)||this.courses[0];return this.course=s,this.active=!0,this.currentIndex=0,this.elapsed=0,this.finished=!1,this.finishTime=0,this.isNewRecord=!1,this.splitDelta=null,this.recording=[],this.recordAccum=0,this.splits=[],this.pbData=this._loadPB(s.id),e.reset(s.start.x,s.start.y,s.start.z,s.startYaw),i.reset(s.startYaw,-.1),s}restartCourse(t,e){return this.course?this.startCourse(this.course.id,t,e):null}update(t,e,i){if(!this.active||!this.course||this.finished)return null;if(this.elapsed+=t,this.recordAccum+=t,this.recording.length===0||this.recordAccum>=.05){this.recordAccum=0;let r=e.getActivePivot();this.recording.push([+this.elapsed.toFixed(3),+e.x.toFixed(2),+e.y.toFixed(2),+e.z.toFixed(2),+e.vx.toFixed(1),+e.vy.toFixed(1),+e.vz.toFixed(1),+e.facingYaw.toFixed(2),e.state,e.ropeActive&&r?1:0,e.ropeHandSide,r?+r.x.toFixed(1):0,r?+r.y.toFixed(1):0,r?+r.z.toFixed(1):0])}let s=this.course.checkpoints[this.currentIndex];if(s&&Math.hypot(e.x-s.x,e.y-s.y,e.z-s.z)<=10.5&&(this.splits.push(this.elapsed),this.pbData&&this.pbData.splits&&typeof this.pbData.splits[this.currentIndex]=="number"&&(this.splitDelta=this.elapsed-this.pbData.splits[this.currentIndex]),i&&i.handleEvent({type:"checkpoint",index:this.currentIndex}),this.currentIndex++,this.currentIndex>=this.course.checkpoints.length)){this.finished=!0,this.finishTime=this.elapsed;let a=this.pbData?this.pbData.bestTime:1/0;if(this.finishTime<a){this.isNewRecord=!0;let o={bestTime:+this.finishTime.toFixed(3),splits:this.splits.map(l=>+l.toFixed(3)),frames:this.recording};this.pbData=o,this._savePB(this.course.id,o)}i&&i.handleEvent({type:"courseFinish"})}return this.sampleGhost(this.elapsed)}sampleGhost(t){if(!this.pbData||!this.pbData.frames||this.pbData.frames.length<2)return null;let e=this.pbData.frames;if(t>e[e.length-1][0]+.5)return null;let i=0,s=e.length-1;for(;i<s-1;){let u=i+s>>1;e[u][0]<=t?i=u:s=u}let r=e[i],a=e[s],o=Math.max(1e-4,a[0]-r[0]),l=Math.max(0,Math.min(1,(t-r[0])/o)),c=this.ghostPlayerProxy;c.x=r[1]+(a[1]-r[1])*l,c.y=r[2]+(a[2]-r[2])*l,c.z=r[3]+(a[3]-r[3])*l,c.vx=r[4]+(a[4]-r[4])*l,c.vy=r[5]+(a[5]-r[5])*l,c.vz=r[6]+(a[6]-r[6])*l,c.speed=Math.hypot(c.vx,c.vy,c.vz);let h=a[7]-r[7];for(;h>Math.PI;)h-=Math.PI*2;for(;h<-Math.PI;)h+=Math.PI*2;return c.facingYaw=r[7]+h*l,c.state=r[8],c.ropeActive=r[9]===1,c.ropeHandSide=r[10]||1,c.pivot=c.ropeActive?{x:r[11],y:r[12],z:r[13]}:null,c}getState(){return{active:this.active,course:this.course,checkpoints:this.course?this.course.checkpoints:[],currentIndex:this.currentIndex,elapsed:this.elapsed,finished:this.finished,finishTime:this.finishTime,isNewRecord:this.isNewRecord,bestTime:this.pbData?this.pbData.bestTime:null,splitDelta:this.splitDelta,hasGhost:!!(this.pbData&&this.pbData.frames&&this.pbData.frames.length>=2)}}}});var ho,du=He(()=>{ho=class{constructor(t,e={}){this.dom=t,this.callbacks=e,this.keys=new Set,this.mouseButtons=new Set,this.pointerLocked=!1,this.dragging=!1,this.lookDeltaX=0,this.lookDeltaY=0,this.gamepadConnected=!1,this._prevGpRestart=!1,this._prevGpMenu=!1,this._prevGpF3=!1,this._bindEvents()}_bindEvents(){window.addEventListener("keydown",t=>{if(t.code==="F3"){t.preventDefault(),this.callbacks.onToggleTelemetry?.();return}if(t.code==="Tab"||t.code==="Escape"){t.code==="Tab"&&t.preventDefault(),this.callbacks.onToggleMenu?.();return}t.code==="KeyR"&&!t.repeat&&this.callbacks.onRestart?.(),t.code==="KeyM"&&!t.repeat&&this.callbacks.onToggleMute?.(),t.code==="KeyH"&&!t.repeat&&this.callbacks.onToggleHelp?.(),this.keys.add(t.code),this.callbacks.onUserGesture?.()}),window.addEventListener("keyup",t=>{this.keys.delete(t.code)}),window.addEventListener("blur",()=>{this.keys.clear(),this.mouseButtons.clear(),this.dragging=!1}),document.addEventListener("pointerlockchange",()=>{this.pointerLocked=document.pointerLockElement===this.dom,this.callbacks.onPointerLockChange?.(this.pointerLocked)}),this.dom.addEventListener("mousedown",t=>{if(this.callbacks.onUserGesture?.(),this.mouseButtons.add(t.button),!this.pointerLocked&&this.callbacks.shouldRequestPointerLock?.())try{this.dom.requestPointerLock?.()}catch{}(t.button===0||t.button===2)&&(this.dragging=!0)}),window.addEventListener("mouseup",t=>{this.mouseButtons.delete(t.button),this.mouseButtons.size===0&&(this.dragging=!1)}),this.dom.addEventListener("contextmenu",t=>t.preventDefault()),window.addEventListener("mousemove",t=>{(this.pointerLocked||this.dragging)&&(this.lookDeltaX+=t.movementX*.0024,this.lookDeltaY+=t.movementY*.0024)}),window.addEventListener("gamepadconnected",()=>{this.gamepadConnected=!0}),window.addEventListener("gamepaddisconnected",()=>{this.gamepadConnected=!1})}requestPointerLock(){try{this.dom.requestPointerLock?.()}catch{}}exitPointerLock(){try{document.pointerLockElement&&document.exitPointerLock?.()}catch{}}poll(t,e=!1){let i=0,s=0;(this.keys.has("KeyD")||this.keys.has("ArrowRight"))&&(i+=1),(this.keys.has("KeyA")||this.keys.has("ArrowLeft"))&&(i-=1),(this.keys.has("KeyW")||this.keys.has("ArrowUp"))&&(s+=1),(this.keys.has("KeyS")||this.keys.has("ArrowDown"))&&(s-=1);let r=this.mouseButtons.has(0)||this.keys.has("KeyE"),a=this.keys.has("ShiftLeft")||this.keys.has("ShiftRight")||e&&this.mouseButtons.has(2),o=this.keys.has("Space"),l=this.keys.has("KeyQ")||this.keys.has("KeyF")||!e&&this.mouseButtons.has(2),c=this.keys.has("KeyC")||this.keys.has("ControlLeft")||this.keys.has("ControlRight"),h=this.lookDeltaX,u=this.lookDeltaY;this.lookDeltaX=0,this.lookDeltaY=0;let d=navigator.getGamepads?navigator.getGamepads():[],p=null;for(let g=0;g<d.length;g++)if(d[g]&&d[g].connected){p=d[g];break}if(this.gamepadConnected=!!p,p){let g=(_,S=.14)=>{if(Math.abs(_)<S)return 0;let I=(Math.abs(_)-S)/(1-S);return Math.sign(_)*I*I},x=g(p.axes[0]||0),m=g(p.axes[1]||0);(Math.abs(x)>0||Math.abs(m)>0)&&(i=Math.max(-1,Math.min(1,i+x)),s=Math.max(-1,Math.min(1,s-m)));let f=g(p.axes[2]||0,.12),v=g(p.axes[3]||0,.12);h+=f*2.75*t,u+=v*2.1*t;let b=_=>!!(p.buttons[_]&&(p.buttons[_].pressed||p.buttons[_].value>.35));(b(7)||b(5))&&(r=!0),b(6)&&(a=!0),b(0)&&(o=!0),(b(2)||b(4))&&(l=!0),b(1)&&(c=!0);let y=b(3)||b(8);y&&!this._prevGpRestart&&this.callbacks.onRestart?.(),this._prevGpRestart=y;let A=b(9);A&&!this._prevGpMenu&&this.callbacks.onToggleMenu?.(),this._prevGpMenu=A;let M=b(12)&&b(13);this._prevGpF3=M}return{moveX:i,moveZ:s,lookX:h,lookY:u,grapple:r,reel:a,jump:o,dash:l,dive:c}}}});var uo,fu=He(()=>{ti();nr();uo=class{constructor(t){this.city=t,this.reset()}reset(){this.elapsed=0,this.touchedGround=!1,this.minY=1/0,this.swingCount=0,this.wallRunCount=0,this.diveCount=0,this.swingTime=0,this.wallRunTime=0,this.diveTime=0,this.distanceTraveled=0,this.prevState=j.AIR,this.prevX=0,this.prevY=0,this.prevZ=0,this.desiredHeading=0,this.swingTimer=0,this.diveCooldown=4.5,this.wallSeekCooldown=3,this.activeDiveTimer=0,this.releaseCooldown=0,this.wallTarget=null,this.waypointIdx=0,this.waypoints=[[25,-240],[240,-280],[350,-40],[280,220],[40,320],[-210,240],[-320,-20],[-230,-260]]}getStartState(){let t=0,e=96,i=40,s=this.city.getBuildingPenetration(t,e,i,-8);return s.depth>0&&s.building&&(e=Math.max(e,s.building.maxY+18)),{x:t,y:e,z:i,yaw:0,vx:3,vy:4,vz:-26}}initPlayer(t,e){this.reset();let i=this.getStartState();t.reset(i.x,i.y,i.z,i.yaw),t.vx=i.vx,t.vy=i.vy,t.vz=i.vz,e.reset(i.yaw,-.14),this.prevX=t.x,this.prevY=t.y,this.prevZ=t.z,this._publishTelemetry(t)}_findNearbyWallRunTarget(t,e,i){let s=this.city.queryXZ(t.x-36,t.x+36,t.z-36,t.z+36),r=null,a=-1e9;for(let o=0;o<s.length;o++){let l=s[o];if(l.maxY<t.y+14||l.minY>t.y-12||l.w<14||l.d<14)continue;let c=l.cx-t.x,h=l.cz-t.z,u=c*e+h*i;if(u<4||u>34)continue;let d=Math.max(l.minX,Math.min(l.maxX,t.x)),p=Math.max(l.minZ,Math.min(l.maxZ,t.z)),g=Math.hypot(t.x-d,t.z-p);if(g<1.2||g>22)continue;let x=d+e*8,m=p+i*8,f=30-g+(l.maxY-t.y)*.12;f>a&&(a=f,r={b:l,tx:x,tz:m,faceDist:g})}return r}_findEmergencyOrForwardAnchor(t,e,i,s,r){let a=Zi(this.city,t.x,t.y+.35,t.z,t.vx,t.vy,t.vz,e,i,s,e,s,{preferHigh:!0});if(a&&(!r||a.y>t.y+10))return a;let o=a,l=a?a.y-t.y:-1e9,c=Math.atan2(-e,-s),h=[0,.55,-.55,1.15,-1.15,1.85,-1.85,Math.PI];for(let u=0;u<h.length;u++){let d=c+h[u],p=Math.cos(.55),g=-Math.sin(d)*p,x=Math.sin(.55),m=-Math.cos(d)*p,f=Zi(this.city,t.x,t.y+.35,t.z,t.vx,t.vy,t.vz,g,x,m,g,m,{preferHigh:!0});if(f){let v=Math.cos(h[u])*18,b=f.y-t.y+v-Math.abs(f.dist-55)*.25;b>l&&(l=b,o=f)}}return o}computeInput(t,e,i){this.elapsed+=t,this.diveCooldown=Math.max(0,this.diveCooldown-t),this.wallSeekCooldown=Math.max(0,this.wallSeekCooldown-t),this.releaseCooldown=Math.max(0,this.releaseCooldown-t);let s=Math.hypot(e.x-this.prevX,e.y-this.prevY,e.z-this.prevZ);this.distanceTraveled+=s,this.prevX=e.x,this.prevY=e.y,this.prevZ=e.z,e.y<this.minY&&(this.minY=e.y),(e.grounded||e.y<=rt.PLAYER_HALF_H+.35)&&(this.touchedGround=!0),e.state===j.SWING?this.swingTime+=t:e.state===j.WALL_RUN?this.wallRunTime+=t:e.state===j.DIVE&&(this.diveTime+=t),e.state!==this.prevState&&(e.state===j.SWING?this.swingCount++:e.state===j.WALL_RUN?this.wallRunCount++:e.state===j.DIVE&&this.diveCount++,this.prevState=e.state);let r=this.waypoints[this.waypointIdx];Math.hypot(r[0]-e.x,r[1]-e.z)<120&&(this.waypointIdx=(this.waypointIdx+1)%this.waypoints.length);let o=this.waypoints[this.waypointIdx],l=o[0]-e.x,c=o[1]-e.z,h=Math.hypot(l,c)||1,u=l/h,d=c/h,g=Math.atan2(-u,-d)-this.desiredHeading;for(;g>Math.PI;)g-=Math.PI*2;for(;g<-Math.PI;)g+=Math.PI*2;this.desiredHeading+=g*Math.min(1,t*2.2);let x=-Math.sin(this.desiredHeading),m=-Math.cos(this.desiredHeading),f=0,v=1,b=!1,y=!1,A=!1,M=!1,_=!1,S=this.desiredHeading,I=.28,w=-Math.sin(S)*Math.cos(I),R=Math.sin(I),P=-Math.cos(S)*Math.cos(I),C=e.y<38||e.y<52&&e.vy<-12;if(e.state===j.WALL_RUN)this.wallTarget=null,v=1,(e.wallRunTimer>.85||e.y<28)&&(A=!0,this.wallSeekCooldown=8.5);else if(e.state===j.DIVE)if(this.activeDiveTimer+=t,e.y>46&&this.activeDiveTimer<1.65)_=!0,I=-.35;else{_=!1,this.diveCooldown=11,this.activeDiveTimer=0;let N=this._findEmergencyOrForwardAnchor(e,x*.85,.52,m*.85,!0);N?(e.attachRopeToAnchor(N),b=!0,y=!0,this.swingTimer=0):e.airDashCharges>0&&(I=.45,M=!0)}else if(e.state===j.SWING&&e.ropeActive){this.swingTimer+=t,b=!0;let N=e.getActivePivot(),k=N?N.y-e.y:20;(e.y<68||e.speed<34||this.swingTimer>.55)&&(y=!0);let z=e.y>48,X=e.vy>7.5&&e.speed>24,G=this.swingTimer>2.4&&e.y>42&&e.vy>1.5,Y=N&&(e.x-N.x)*x+(e.z-N.z)*m>8;(z&&X&&(this.swingTimer>.85||Y)||G||k<8&&e.y>55)&&(A=!0,b=!1,y=!1,this.releaseCooldown=.42,this.swingTimer=0)}else{if(C){let N=this._findEmergencyOrForwardAnchor(e,x*.8,.6,m*.8,!0);N?(e.attachRopeToAnchor(N),b=!0,y=!0,this.swingTimer=0):e.airDashCharges>0&&(I=.55,M=!0)}else if(this.diveCooldown<=0&&e.y>76&&e.vy<4&&this.releaseCooldown<=0){let N=this.city.getSupportHeightAt(e.x+e.vx*.7,e.z+e.vz*.7);e.y-N>52&&(_=!0,this.activeDiveTimer=0)}else if(this.wallSeekCooldown<=0&&e.y>40&&e.y<145&&e.vy>-11&&e.speed>12){let N=this._findNearbyWallRunTarget(e,x,m);if(N){this.wallTarget=N;let k=N.tx-e.x,z=N.tz-e.z,X=Math.hypot(k,z)||1,G=Math.cos(i.yaw),Y=-Math.sin(i.yaw),et=-Math.sin(i.yaw),ot=-Math.cos(i.yaw);f=Math.max(-1,Math.min(1,(k/X*G+z/X*Y)*1.6)),v=Math.max(-1,Math.min(1,(k/X*et+z/X*ot)*1.4)),N.faceDist>9&&N.faceDist<19&&e.airDashCharges>0&&e.y>46&&(w=k/X,R=.08,P=z/X,M=!0)}}if(!_&&!b&&this.releaseCooldown<=0&&(e.vy<-2.5||e.y<60)){let N=this._findEmergencyOrForwardAnchor(e,x*.85,.48,m*.85,e.y<52);N&&N.y>e.y+8?(e.attachRopeToAnchor(N),b=!0,y=e.y<64,this.swingTimer=0):e.airDashCharges>0&&e.y<50&&(I=.45,M=!0)}}let D=Math.hypot(w,R,P)||1;return w/=D,R/=D,P/=D,this._publishTelemetry(e),{moveX:f,moveZ:v,aimX:w,aimY:R,aimZ:P,camYaw:i.yaw,grapple:b,reel:y,jump:A,dash:M,dive:_}}_publishTelemetry(t){window.__demo={active:!0,elapsed:+this.elapsed.toFixed(2),touchedGround:this.touchedGround,minY:this.minY===1/0?+t.y.toFixed(2):+this.minY.toFixed(2),swingCount:this.swingCount,wallRunCount:this.wallRunCount,diveCount:this.diveCount,swingTime:+this.swingTime.toFixed(2),wallRunTime:+this.wallRunTime.toFixed(2),diveTime:+this.diveTime.toFixed(2),distanceTraveled:Math.round(this.distanceTraveled),state:t.state,speedKmh:Math.round(t.speed*3.6)}}}});function Qs(n){let t=Math.max(0,n),e=Math.floor(t/60),i=t-e*60;return`${String(e).padStart(2,"0")}:${i<10?"0":""}${i.toFixed(2)}`}var ug,fo,pu=He(()=>{ti();xo();ug={[j.GROUND]:"RUN",[j.AIR]:"AIR",[j.SWING]:"SWING",[j.WALL_RUN]:"WALL RUN",[j.DIVE]:"DIVE",[j.AIR_DASH]:"DASH",[j.ROLL]:"ROLL"};fo=class{constructor(t,e={}){this.root=t,this.callbacks=e,this.telemetryVisible=!1,this.menuOpen=!1,this.helpVisible=!0,this.startDismissed=!1,this.maxSamples=480,this.ropeErrHistory=[],this.energyHistory=[],this.keHistory=[],this.peHistory=[],this.peakRopeErrCm=0,this.fpsSmooth=60,this._buildDOM()}_buildDOM(){this.root.innerHTML=`
      <!-- Center Minimal Reticle -->
      <div id="hud-reticle" class="reticle">
        <div class="reticle-dot"></div>
        <div class="reticle-ring"></div>
      </div>

      <!-- Top-Center Time Attack Bar (hidden in Free Roam) -->
      <div id="hud-race" class="hud-race hidden">
        <div class="race-title" id="race-title"></div>
        <div class="race-row">
          <span class="race-timer" id="race-timer">00:00.00</span>
          <span class="race-cp" id="race-cp">0 / 10</span>
          <span class="race-delta" id="race-delta"></span>
        </div>
        <div class="race-pb" id="race-pb"></div>
      </div>

      <!-- Course Finish Banner -->
      <div id="hud-finish" class="hud-finish hidden">
        <div class="finish-kicker" id="finish-kicker">COURSE COMPLETE</div>
        <div class="finish-time" id="finish-time">00:00.00</div>
        <div class="finish-sub" id="finish-sub"></div>
        <div class="finish-actions">
          <button class="ui-btn primary" id="btn-finish-retry">\uB2E4\uC2DC \uB2EC\uB9AC\uAE30 (\uACE0\uC2A4\uD2B8 \uB300\uC804) [R]</button>
          <button class="ui-btn" id="btn-finish-menu">\uCF54\uC2A4 \uC120\uD0DD [Tab]</button>
        </div>
      </div>

      <!-- Top-Left Demo Mode Pill (only in ?demo=1) -->
      <div id="hud-demo" class="hud-demo hidden">
        <span class="demo-dot"></span>
        <span id="demo-label">DEMO \xB7 00:00 \xB7 AIRBORNE</span>
      </div>

      <!-- Bottom-Right Minimal Speedometer & Dash Pip -->
      <div id="hud-speed" class="hud-speed">
        <div class="speed-state" id="hud-state">AIR</div>
        <div class="speed-num-row">
          <span class="speed-num" id="hud-speed-num">0</span>
          <span class="speed-unit">km/h</span>
        </div>
        <div class="speed-meta">
          <span class="dash-pip" id="hud-dash-pip" title="Air Dash Ready"></span>
          <span class="dash-label" id="hud-dash-label">DASH</span>
          <span class="alt-label" id="hud-alt">0m</span>
        </div>
      </div>

      <!-- Bottom-Left Minimal District Tag + Subtle Control Strip -->
      <div id="hud-corner" class="hud-corner">
        <div class="district-tag" id="hud-district">\uAE08\uC735\uAC00 \xB7 Financial Core</div>
        <div class="hint-strip" id="hud-hints">
          <span><b>LMB / E</b> \uAC08\uACE0\uB9AC</span>
          <span><b>Shift / RMB</b> \uAC10\uC544\uC62C\uB9AC\uAE30</span>
          <span><b>Space</b> \uC810\uD504 \xB7 \uBCBD\uCC28\uAE30 \xB7 \uBC1C\uC0AC</span>
          <span><b>Q / F</b> \uACF5\uC911 \uB300\uC2DC</span>
          <span><b>C / Ctrl</b> \uAE09\uAC15\uD558 \xB7 \uAD6C\uB974\uAE30</span>
          <span><b>Tab</b> \uBAA8\uB4DC</span>
          <span><b>F3</b> \uBB3C\uB9AC \uADF8\uB798\uD504</span>
        </div>
      </div>

      <!-- F3 Real-Time Physics Telemetry Graphs -->
      <div id="hud-f3" class="hud-f3 hidden">
        <div class="f3-header">
          <span>F3 PHYSICS TELEMETRY</span>
          <span id="f3-fps">60 FPS</span>
        </div>
        <div class="f3-stats" id="f3-stats"></div>
        <div class="f3-chart-block">
          <div class="f3-chart-head">
            <span>\uB85C\uD504 \uAE38\uC774 \uC624\uCC28 (Rope Length Error)</span>
            <span id="f3-rope-val">0.000 cm</span>
          </div>
          <canvas id="f3-rope-canvas" width="340" height="96"></canvas>
        </div>
        <div class="f3-chart-block">
          <div class="f3-chart-head">
            <span>\uCD1D \uC5ED\uD559\uC801 \uC5D0\uB108\uC9C0 (E = KE + PE)</span>
            <span id="f3-energy-val">0 J/kg</span>
          </div>
          <canvas id="f3-energy-canvas" width="340" height="106"></canvas>
        </div>
      </div>

      <!-- Initial Crisp Launch Overlay -->
      <div id="start-overlay" class="start-overlay">
        <div class="start-card">
          <div class="start-kicker">3D PROCEDURAL CITY GRAPPLE SWING</div>
          <h1>GRAPPLE CITY</h1>
          <p class="start-sub">\uBE4C\uB529 \uC232\uC744 \uAC00\uB974\uB294 \uC9C4\uC9DC \uC9C4\uC790 \uBB3C\uB9AC \uADF8\uB798\uD50C \uC2A4\uC719</p>
          <div class="start-quick-grid">
            <div><b>\uC88C\uD074\uB9AD / E</b><span>\uAC74\uBB3C \uBA74\xB7\uBAA8\uC11C\uB9AC \uAC08\uACE0\uB9AC</span></div>
            <div><b>Shift / \uC6B0\uD074\uB9AD</b><span>\uB85C\uD504 \uAC10\uC544\uC62C\uB9AC\uAE30 (\uAC00\uC18D)</span></div>
            <div><b>Space</b><span>\uBC1C\uC0AC \uC810\uD504 \xB7 \uBCBD \uCC28\uAE30</span></div>
            <div><b>C / Ctrl</b><span>\uAE09\uAC15\uD558 \xB7 \uCC29\uC9C0 \uAD6C\uB974\uAE30</span></div>
            <div><b>Q / F / \uC6B0\uD074\uB9AD</b><span>\uACF5\uC911 \uB300\uC2DC</span></div>
            <div><b>Gamepad</b><span>RT \uAC08\uACE0\uB9AC \xB7 LT \uAC10\uAE30 \xB7 A/B/X</span></div>
          </div>
          <div class="start-actions">
            <button class="ui-btn primary large" id="btn-start-play">\uBC14\uB85C \uB0A0\uC544\uC624\uB974\uAE30</button>
            <button class="ui-btn large" id="btn-start-courses">\uD0C0\uC784\uC5B4\uD0DD \uCF54\uC2A4</button>
          </div>
        </div>
      </div>

      <!-- Mode / Course / District Menu (Tab / Esc) -->
      <div id="menu-overlay" class="menu-overlay hidden">
        <div class="menu-card">
          <div class="menu-head">
            <h2>\uBAA8\uB4DC & \uCF54\uC2A4 \uC120\uD0DD</h2>
            <button class="ui-close" id="btn-menu-close">\u2715</button>
          </div>

          <div class="menu-section">
            <div class="menu-label">\uC790\uC720 \uBE44\uD589 (\uAD6C\uC5ED\uBCC4 \uC989\uC2DC \uC774\uB3D9)</div>
            <div class="menu-grid-4">
              <button class="menu-tile" data-district="financial"><b>\uAE08\uC735\uAC00</b><span>\uCD08\uACE0\uCE35 \uC720\uB9AC \uD611\uACE1</span></button>
              <button class="menu-tile" data-district="redev"><b>\uC7AC\uAC1C\uBC1C \uC9C0\uAD6C</b><span>\uD06C\uB808\uC778 \xB7 \uCF58\uD06C\uB9AC\uD2B8</span></button>
              <button class="menu-tile" data-district="harbor"><b>\uD56D\uB9CC \uC9C0\uAD6C</b><span>\uBD80\uB450 \xB7 \uAC20\uD2B8\uB9AC \xB7 \uBC14\uB2E4</span></button>
              <button class="menu-tile" data-district="midtown"><b>\uBBF8\uB4DC\uD0C0\uC6B4</b><span>\uD14C\uB77C\uC2A4 \xB7 \uBCBD \uB2EC\uB9AC\uAE30</span></button>
            </div>
          </div>

          <div class="menu-section">
            <div class="menu-label">\uD0C0\uC784\uC5B4\uD0DD 3\uCF54\uC2A4 (\uCD5C\uACE0 \uAE30\uB85D \uACE0\uC2A4\uD2B8 \uB300\uC804)</div>
            <div class="menu-course-list" id="menu-course-list"></div>
          </div>

          <div class="menu-footer">
            <div class="menu-seed-row">
              <span>\uB3C4\uC2DC \uC2DC\uB4DC:</span>
              <input type="number" id="menu-seed-input" class="seed-input" />
              <button class="ui-btn small" id="btn-apply-seed">\uC7AC\uC0DD\uC131</button>
            </div>
            <div class="menu-toggles">
              <button class="ui-btn small" id="btn-toggle-f3">F3 \uADF8\uB798\uD504</button>
              <button class="ui-btn small" id="btn-toggle-mute">\uC18C\uB9AC \uCF1C\uC9D0 [M]</button>
            </div>
          </div>
        </div>
      </div>
    `,this.reticleEl=this.root.querySelector("#hud-reticle"),this.raceEl=this.root.querySelector("#hud-race"),this.raceTitleEl=this.root.querySelector("#race-title"),this.raceTimerEl=this.root.querySelector("#race-timer"),this.raceCpEl=this.root.querySelector("#race-cp"),this.raceDeltaEl=this.root.querySelector("#race-delta"),this.racePbEl=this.root.querySelector("#race-pb"),this.finishEl=this.root.querySelector("#hud-finish"),this.finishKickerEl=this.root.querySelector("#finish-kicker"),this.finishTimeEl=this.root.querySelector("#finish-time"),this.finishSubEl=this.root.querySelector("#finish-sub"),this.demoEl=this.root.querySelector("#hud-demo"),this.demoLabelEl=this.root.querySelector("#demo-label"),this.stateEl=this.root.querySelector("#hud-state"),this.speedNumEl=this.root.querySelector("#hud-speed-num"),this.dashPipEl=this.root.querySelector("#hud-dash-pip"),this.altEl=this.root.querySelector("#hud-alt"),this.districtEl=this.root.querySelector("#hud-district"),this.hintsEl=this.root.querySelector("#hud-hints"),this.f3El=this.root.querySelector("#hud-f3"),this.f3FpsEl=this.root.querySelector("#f3-fps"),this.f3StatsEl=this.root.querySelector("#f3-stats"),this.f3RopeValEl=this.root.querySelector("#f3-rope-val"),this.f3EnergyValEl=this.root.querySelector("#f3-energy-val"),this.ropeCanvas=this.root.querySelector("#f3-rope-canvas"),this.energyCanvas=this.root.querySelector("#f3-energy-canvas"),this.ropeCtx=this.ropeCanvas.getContext("2d"),this.energyCtx=this.energyCanvas.getContext("2d"),this.startEl=this.root.querySelector("#start-overlay"),this.menuEl=this.root.querySelector("#menu-overlay"),this.courseListEl=this.root.querySelector("#menu-course-list"),this.seedInputEl=this.root.querySelector("#menu-seed-input"),this.muteBtnEl=this.root.querySelector("#btn-toggle-mute"),this._bindButtons()}_bindButtons(){this.root.querySelector("#btn-start-play").addEventListener("click",()=>{this.dismissStart(),this.callbacks.onStartPlay?.()}),this.root.querySelector("#btn-start-courses").addEventListener("click",()=>{this.dismissStart(),this.setMenuOpen(!0)}),this.root.querySelector("#btn-menu-close").addEventListener("click",()=>{this.setMenuOpen(!1)}),this.root.querySelector("#btn-finish-retry").addEventListener("click",()=>{this.finishEl.classList.add("hidden"),this.callbacks.onRestart?.()}),this.root.querySelector("#btn-finish-menu").addEventListener("click",()=>{this.finishEl.classList.add("hidden"),this.setMenuOpen(!0)}),this.root.querySelectorAll("[data-district]").forEach(t=>{t.addEventListener("click",()=>{let e=t.getAttribute("data-district");this.setMenuOpen(!1),this.callbacks.onSelectDistrict?.(e)})}),this.root.querySelector("#btn-apply-seed").addEventListener("click",()=>{let t=parseInt(this.seedInputEl.value,10);Number.isFinite(t)&&(this.setMenuOpen(!1),this.callbacks.onChangeSeed?.(t))}),this.root.querySelector("#btn-toggle-f3").addEventListener("click",()=>{this.toggleTelemetry()}),this.muteBtnEl.addEventListener("click",()=>{this.callbacks.onToggleMute?.()})}dismissStart(){this.startDismissed=!0,this.startEl.classList.add("hidden")}setDemoModeUI(t){this.demoEl.classList.toggle("hidden",!t),t&&this.dismissStart()}setMuteLabel(t){this.muteBtnEl.textContent=t?"\uC18C\uB9AC \uAEBC\uC9D0 [M]":"\uC18C\uB9AC \uCF1C\uC9D0 [M]"}toggleHelp(){this.helpVisible=!this.helpVisible,this.hintsEl.classList.toggle("hidden",!this.helpVisible)}toggleTelemetry(){return this.telemetryVisible=!this.telemetryVisible,this.f3El.classList.toggle("hidden",!this.telemetryVisible),this.telemetryVisible}setMenuOpen(t){this.menuOpen=t,this.menuEl.classList.toggle("hidden",!t),t?this.callbacks.onMenuOpened?.():this.callbacks.onMenuClosed?.()}populateCourses(t,e,i){this.seedInputEl.value=String(i),this.courseListEl.innerHTML=t.map(s=>{let r=e(s.id),a=r!=null?`PB ${Qs(r)} \xB7 \uACE0\uC2A4\uD2B8 \uD65C\uC131`:"\uAE30\uB85D \uC5C6\uC74C \xB7 \uC644\uC8FC \uC2DC \uACE0\uC2A4\uD2B8 \uC0DD\uC131";return`
        <button class="course-row" data-course="${s.id}">
          <div>
            <div class="course-name">${s.name}</div>
            <div class="course-sub">${s.subtitle}</div>
          </div>
          <div class="course-pb">${a}</div>
        </button>
      `}).join(""),this.courseListEl.querySelectorAll("[data-course]").forEach(s=>{s.addEventListener("click",()=>{let r=s.getAttribute("data-course");this.setMenuOpen(!1),this.callbacks.onSelectCourse?.(r)})})}update(t,e,i,s){let r=Math.max(1e-4,t);this.fpsSmooth+=(Math.min(240,1/r)-this.fpsSmooth)*.08;let a=!e.ropeActive&&!!e.currentTarget;this.reticleEl.classList.toggle("locked",a),this.reticleEl.classList.toggle("swinging",e.ropeActive);let o=Math.round(e.speed*3.6);this.speedNumEl.textContent=String(o),this.stateEl.textContent=ug[e.state]||e.state,this.stateEl.dataset.state=e.state,this.dashPipEl.classList.toggle("ready",e.airDashCharges>0),this.altEl.textContent=`${Math.max(0,Math.round(e.y-.9))}m`;let l=_o(e.x,e.z);if(this.districtEl.textContent=ac[l]||l,i&&i.active&&i.course){if(this.raceEl.classList.remove("hidden"),this.raceTitleEl.textContent=i.course.name,this.raceTimerEl.textContent=Qs(i.finished?i.finishTime:i.elapsed),this.raceCpEl.textContent=`${i.currentIndex} / ${i.checkpoints.length}`,i.splitDelta!=null){let h=i.splitDelta<=0?"":"+";this.raceDeltaEl.textContent=`${h}${i.splitDelta.toFixed(2)}s`,this.raceDeltaEl.className=`race-delta ${i.splitDelta<=0?"ahead":"behind"}`}else this.raceDeltaEl.textContent="";i.bestTime!=null?this.racePbEl.textContent=`\uCD5C\uACE0 \uAE30\uB85D ${Qs(i.bestTime)} \xB7 \uACE0\uC2A4\uD2B8 \uC8FC\uD589 \uC911`:this.racePbEl.textContent="\uCCAB \uC644\uC8FC \uC2DC \uCD5C\uACE0 \uAE30\uB85D \uACE0\uC2A4\uD2B8 \uC800\uC7A5",i.finished&&this.finishEl.classList.contains("hidden")&&(this.finishEl.classList.remove("hidden"),this.finishKickerEl.textContent=i.isNewRecord?"NEW PERSONAL BEST \xB7 \uACE0\uC2A4\uD2B8 \uAC31\uC2E0!":"COURSE COMPLETE",this.finishTimeEl.textContent=Qs(i.finishTime),this.finishSubEl.textContent=i.bestTime!=null?`\uCD5C\uACE0 \uAE30\uB85D: ${Qs(i.bestTime)}`:"")}else this.raceEl.classList.add("hidden"),this.finishEl.classList.add("hidden");if(s&&s.active){let h=Math.floor(s.elapsed/60),u=Math.floor(s.elapsed%60),d=s.touchedGround?"TOUCHED":"AIRBORNE";this.demoLabelEl.textContent=`DEMO \xB7 ${String(h).padStart(2,"0")}:${String(u).padStart(2,"0")} \xB7 ${d} \xB7 \uC2A4\uC719 ${s.swingCount} \xB7 \uBCBD\uB2EC\uB9AC\uAE30 ${s.wallRunCount} \xB7 \uAE09\uAC15\uD558 ${s.diveCount}`}let c=e.ropeActive?e.ropeLengthError*100:0;c>this.peakRopeErrCm&&(this.peakRopeErrCm=c),this.ropeErrHistory.push(c),this.energyHistory.push(e.totalEnergy),this.keHistory.push(e.kineticEnergy),this.peHistory.push(e.potentialEnergy),this.ropeErrHistory.length>this.maxSamples&&(this.ropeErrHistory.shift(),this.energyHistory.shift(),this.keHistory.shift(),this.peHistory.shift()),this.telemetryVisible&&this._renderTelemetry(e,c)}_renderTelemetry(t,e){this.f3FpsEl.textContent=`${Math.round(this.fpsSmooth)} FPS`;let i=Math.max(0,t.ropeAnchors.length-1),s=t.ropeActive&&t.ropeAnchors[0]?`#${t.ropeAnchors[0].buildingId}`:"\u2014",r=t.ropeActive&&t.energyRef>1?(t.totalEnergy-t.energyRef)/t.energyRef*100:0;this.f3StatsEl.innerHTML=`<span>\uC0C1\uD0DC <b>${t.state}</b></span><span>\uC18D\uB3C4 <b>${t.speed.toFixed(1)} m/s</b></span><span>\uB85C\uD504 <b>${t.ropeActive?t.ropeLength.toFixed(1)+"m":"\u2014"}</b> (\uAEBE\uC784 ${i})</span><span>\uBD80\uCC29 \uAC74\uBB3C <b>${s}</b></span>`,this.f3RopeValEl.textContent=`${e.toFixed(4)} cm (peak ${this.peakRopeErrCm.toFixed(4)} cm)`,this.f3EnergyValEl.textContent=`${t.totalEnergy.toFixed(1)} J/kg (${r>=0?"+":""}${r.toFixed(2)}%)`;let a=this.ropeCtx,o=this.ropeCanvas.width,l=this.ropeCanvas.height;a.clearRect(0,0,o,l),a.fillStyle="rgba(10, 16, 26, 0.86)",a.fillRect(0,0,o,l);let c=Math.max(1.2,...this.ropeErrHistory)*1.1,h=l-1/c*(l-14)-6;if(a.strokeStyle="rgba(255, 92, 92, 0.65)",a.setLineDash([4,4]),a.beginPath(),a.moveTo(0,h),a.lineTo(o,h),a.stroke(),a.setLineDash([]),a.fillStyle="rgba(255, 130, 130, 0.85)",a.font="10px monospace",a.fillText("1.00 cm limit",6,Math.max(12,h-3)),this.ropeErrHistory.length>1){a.strokeStyle="#4df4ff",a.lineWidth=1.8,a.beginPath();for(let m=0;m<this.ropeErrHistory.length;m++){let f=m/(this.maxSamples-1)*o,v=l-this.ropeErrHistory[m]/c*(l-14)-6;m===0?a.moveTo(f,v):a.lineTo(f,v)}a.stroke()}let u=this.energyCtx,d=this.energyCanvas.width,p=this.energyCanvas.height;u.clearRect(0,0,d,p),u.fillStyle="rgba(10, 16, 26, 0.86)",u.fillRect(0,0,d,p);let g=100;for(let m=0;m<this.energyHistory.length;m++)this.energyHistory[m]>g&&(g=this.energyHistory[m]);g*=1.12;let x=(m,f,v=1.6)=>{if(!(m.length<2)){u.strokeStyle=f,u.lineWidth=v,u.beginPath();for(let b=0;b<m.length;b++){let y=b/(this.maxSamples-1)*d,A=p-m[b]/g*(p-18)-6;b===0?u.moveTo(y,A):u.lineTo(y,A)}u.stroke()}};x(this.peHistory,"rgba(72, 232, 168, 0.65)",1.2),x(this.keHistory,"rgba(255, 186, 73, 0.72)",1.2),x(this.energyHistory,"#5cf2ff",2.1),u.font="10px monospace",u.fillStyle="#5cf2ff",u.fillText("E_total",6,12),u.fillStyle="#ffba49",u.fillText("KE",62,12),u.fillStyle="#48e8a8",u.fillText("PE",88,12),u.fillStyle="rgba(200,220,240,0.6)",u.fillText(`${Math.round(g)} J/kg`,d-64,12)}}});function po(){return new Promise(n=>setTimeout(n,0))}function dg(n){let i=n.buildings.filter(p=>p.maxY>=120&&Math.abs(p.cx)<420&&Math.abs(p.cz)<420);i.sort((p,g)=>g.maxY-p.maxY);let s=[{face:"minX",nx:-1,nz:0,sx:0,sz:1},{face:"maxX",nx:1,nz:0,sx:0,sz:1},{face:"minZ",nx:0,nz:-1,sx:1,sz:0},{face:"maxZ",nx:0,nz:1,sx:1,sz:0}];for(let p of i){let g=p.maxY-2;for(let x of s){let m=x.face==="minX"?p.minX:x.face==="maxX"?p.maxX:p.cx,f=x.face==="minZ"?p.minZ:x.face==="maxZ"?p.maxZ:p.cz,v=g,b=x.nx,y=x.nz}}let r=n.buildings.filter(p=>p.minY>=52&&(p.w>=20||p.d>=20));for(let p of r){let g=p.w>=p.d,x=g?p.maxX-4:p.cx,m=p.minY,f=g?p.cz:p.maxZ-4;if(!n.isPointOnBuildingSurface(x,m,f,p.id,.001))continue;let v=g?0:1,b=g?1:0,y=!0;for(let S=-10;S<=10;S++){let I=S/10*.84,w=x+v*34*Math.sin(I),R=m-34*Math.cos(I),P=f+b*34*Math.sin(I);if(R<4){y=!1;break}if(n.getBuildingPenetration(w,R,P,-2.5).depth>0){y=!1;break}}if(!y)continue;let A=x+v*34*Math.sin(.72),M=m-34*Math.cos(.72),_=f+b*34*Math.sin(.72);return{anchor:{x,y:m,z:f,nx:0,ny:-1,nz:0,buildingId:p.id},startPos:{x:A,y:M,z:_},L:34,startAngle:.72}}let a=i[0]||n.buildings[0],o=a.maxX,l=a.maxY,c=a.maxZ,h=.55,u=34*Math.sin(h),d=Math.sqrt(rt.GRAVITY*u*Math.tan(h));return{anchor:{x:o,y:l,z:c,nx:1,ny:0,nz:0,buildingId:a.id},startPos:{x:o+u*Math.SQRT1_2,y:l-34*Math.cos(h),z:c+u*Math.SQRT1_2},startVel:{x:-d*Math.SQRT1_2,y:0,z:d*Math.SQRT1_2},L:34,startAngle:h}}async function mu(n,t){let e=performance.now(),i=document.createElement("div");i.id="verify-overlay",i.innerHTML=`
    <div class="verify-card">
      <div class="verify-head">
        <div>
          <div class="verify-kicker">AUTOMATED PHYSICS VERIFICATION</div>
          <h2>\uBE4C\uB529 \uC232 \uADF8\uB798\uD50C \uC2A4\uC719 \xB7 \uAC80\uC99D \uB9AC\uD3EC\uD2B8</h2>
        </div>
        <div class="verify-badge running" id="verify-status-badge">RUNNING...</div>
      </div>
      <div class="verify-progress-wrap">
        <div class="verify-progress-bar" id="verify-progress-bar"></div>
      </div>
      <div class="verify-progress-label" id="verify-progress-label">\uC2DC\uBBAC\uB808\uC774\uC158 \uCD08\uAE30\uD654 \uC911...</div>
      <table class="verify-table">
        <thead>
          <tr>
            <th>\uAC80\uC99D \uD56D\uBAA9</th>
            <th>\uAE30\uC900 (Expected)</th>
            <th>\uCE21\uC815\uAC12 (Measured)</th>
            <th>\uACB0\uACFC</th>
          </tr>
        </thead>
        <tbody id="verify-tbody">
          <tr><td colspan="4" class="verify-muted">\uC2E4\uD589 \uB300\uAE30 \uC911...</td></tr>
        </tbody>
      </table>
      <div class="verify-footer">
        <span id="verify-meta">window.__verify \uB300\uAE30 \uC911</span>
        <button id="verify-play-btn" class="verify-btn" style="display:none;">\uC790\uC720 \uBE44\uD589\uC73C\uB85C \uC774\uB3D9</button>
      </div>
    </div>
  `,t.appendChild(i);let s=i.querySelector("#verify-progress-bar"),r=i.querySelector("#verify-progress-label"),a=i.querySelector("#verify-tbody"),o=i.querySelector("#verify-status-badge"),l=i.querySelector("#verify-meta"),c=i.querySelector("#verify-play-btn"),h=(Rt,Wt)=>{s.style.width=`${Math.round(Rt)}%`,r.textContent=Wt};window.__verify={done:!1,checks:[]},h(5,"1/2 \xB7 \uAC10\uC544\uC62C\uB9AC\uAE30 \uC5C6\uB294 60\uCD08 \uC21C\uC218 \uC9C4\uC790 \uC2A4\uC719 \uC2DC\uBBAC\uB808\uC774\uC158 \uC2E4\uD589 \uC911..."),await po();let u=dg(n),d=new mn(n);d.reset(u.startPos.x,u.startPos.y,u.startPos.z,0),u.startVel&&(d.vx=u.startVel.x,d.vy=u.startVel.y,d.vz=u.startVel.z);let p=d.attachRopeToAnchor(u.anchor),g=n.isPointOnBuildingSurface(u.anchor.x,u.anchor.y,u.anchor.z,u.anchor.buildingId,.01),x=1/60,m=3600,f=d.totalEnergy,v=u.anchor.y-u.L,b=Math.max(1,f-rt.GRAVITY*v),y=0,A=0,M=1/0,_=-1/0,S=0,I=!1,w={moveX:0,moveZ:0,aimX:0,aimY:0,aimZ:-1,camYaw:0,grapple:!0,reel:!1,jump:!1,dash:!1,dive:!1,passiveSwingOnly:!0};for(let Rt=0;Rt<m;Rt++){d.step(x,w),d.ropeActive||(I=!0);let Wt=Math.abs(d.totalEnergy-f);Wt>y&&(y=Wt);let he=d.ropeLengthError;he>A&&(A=he),d.y<M&&(M=d.y),d.y>_&&(_=d.y),d.speed>S&&(S=d.speed),Rt%600===599&&(h(5+Rt/m*35,`1/2 \xB7 60\uCD08 \uC21C\uC218 \uC9C4\uC790 \uC2A4\uC719 \uAC80\uC99D \uC911 (${Math.round((Rt+1)/60)}s / 60s)...`),await po())}let R=y/b*100,P=y/Math.max(1,f)*100,C=A*100;h(42,"2/2 \xB7 \uBB34\uC791\uC704 \uC785\uB825 3\uBD84(180\uCD08) \uAC74\uBB3C \uAD00\uD1B5 \uBC0F \uAC08\uACE0\uB9AC \uBD80\uCC29 \uAC80\uC0AC \uC2DC\uC791..."),await po();let D=new fi(20260499),N=new mn(n),k=12,z=48,X=-18,G=n.getBuildingPenetration(k,z,X,-4);G.depth>0&&G.building&&(z=G.building.maxY+4),N.reset(k,z,X,0);let Y=0,et=0,ot=0,It=0;N.onGrappleAttach=Rt=>{let Wt=n.buildings[Rt.buildingId];if(Wt&&n.isPointOnBuildingSurface(Rt.x,Rt.y,Rt.z,Rt.buildingId,.02)){Y++;let B=Math.min(Math.abs(Rt.x-Wt.minX),Math.abs(Rt.x-Wt.maxX)),Me=Math.min(Math.abs(Rt.y-Wt.minY),Math.abs(Rt.y-Wt.maxY)),ee=Math.min(Math.abs(Rt.z-Wt.minZ),Math.abs(Rt.z-Wt.maxZ));ot=Math.max(ot,Math.min(B,Me,ee))}else et++};let Z=0,st=0,ht=10800,ft=0,at=.2,St=0,Jt=1,wt=!1,jt=!1,re=!1,Ht=0,be=new Set;for(let Rt=0;Rt<ht;Rt++){Rt>=Ht&&(Ht=Rt+D.int(8,45),ft+=D.range(-1.35,1.35),at=D.range(-.65,1.15),St=D.range(-1,1),Jt=D.range(-1,1),wt=D.chance(.56),jt=wt&&D.chance(.45),re=!wt&&D.chance(.28));let Wt=Math.cos(at),he={moveX:St,moveZ:Jt,aimX:-Math.sin(ft)*Wt,aimY:Math.sin(at),aimZ:-Math.cos(ft)*Wt,camYaw:ft,grapple:wt,reel:jt,jump:D.chance(.08),dash:D.chance(.06),dive:re};N.step(x,he),be.add(N.state),N.ropeActive&&N.ropeTaut&&(It=Math.max(It,N.ropeLengthError*100));let B=n.getBuildingPenetration(N.x,N.y,N.z,.002),Me=n.getBuildingPenetration(N.x,N.y-.65,N.z,.002),ee=n.getBuildingPenetration(N.x,N.y+.65,N.z,.002),qt=Math.max(B.depth,Me.depth,ee.depth);if(qt>0&&(Z++,qt>st&&(st=qt)),Rt%1080===1079){let ct=Math.round((Rt+1)/60);h(42+Rt/ht*53,`2/2 \xB7 \uBB34\uC791\uC704 \uC785\uB825 3\uBD84 \uAC74\uBB3C \uAD00\uD1B5/\uAC08\uACE0\uB9AC \uAC80\uC0AC \uC911 (${ct}s / 180s)...`),await po()}}let ce=40,Ne=0;for(let Rt=0;Rt<ce;Rt++){let Wt=Rt/ce*Math.PI*2,he=1.25+Rt%5*.06,B=D.range(-450,450),Me=D.range(-450,450),ee=n.getSupportHeightAt(B,Me)+35,qt=Zi(n,B,ee,Me,0,5,0,-Math.sin(Wt)*Math.cos(he),Math.sin(he),-Math.cos(Wt)*Math.cos(he),0,0);qt?n.isPointOnBuildingSurface(qt.x,qt.y,qt.z,qt.buildingId,.02)?Y++:et++:Ne++}let ae=Math.round(performance.now()-e),Pe=[{name:"\uAC10\uC544\uC62C\uB9AC\uAE30 \uC5C6\uC774 60\uCD08 \uC2A4\uC719 \uC5D0\uB108\uC9C0 \uBCC0\uD654",expected:"\u2264 2.0%",measured:`${R.toFixed(4)}% (\uC804\uCCB4 E \uB300\uBE44 ${P.toFixed(4)}%, \uCD5C\uACE0\uC18D\uB3C4 ${(S*3.6).toFixed(0)} km/h)`,pass:p&&g&&!I&&R<=2},{name:"60\uCD08 \uC2A4\uC719 \uB85C\uD504 \uAE38\uC774 \uC624\uCC28",expected:"\u2264 1.00 cm",measured:`${C.toFixed(5)} cm (\uB79C\uB364 3\uBD84 \uCD5C\uB300 ${It.toFixed(4)} cm)`,pass:p&&!I&&C<=1},{name:"\uBB34\uC791\uC704 \uC785\uB825 3\uBD84 \uAC74\uBB3C \uAD00\uD1B5",expected:"0\uD68C",measured:`${Z}\uD68C (\uCD5C\uB300 \uCE68\uD22C ${st.toFixed(4)}m \xB7 10,800\uD504\uB808\uC784 \xB7 \uBAA8\uC11C\uB9AC \uAEBE\uC784 ${N.wrapEventsTotal}\uD68C)`,pass:Z===0},{name:"\uAC08\uACE0\uB9AC \uD5C8\uACF5 \uBD80\uCC29",expected:"0\uD68C",measured:`${et}\uD68C (\uC2E4\uC81C \uAC74\uBB3C \uBD80\uCC29 ${Y}\uD68C \xB7 \uCD5C\uB300 \uBA74 \uC624\uCC28 ${(ot*1e3).toFixed(2)}mm \xB7 \uD5C8\uACF5 \uAC70\uBD80 ${Ne}/${ce})`,pass:et===0&&Y>0}],de=Pe.every(Rt=>Rt.pass);return window.__verify={done:!0,passed:de,durationMs:ae,checks:Pe.map(({name:Rt,pass:Wt,measured:he,expected:B})=>({name:Rt,pass:Wt,measured:he,expected:B}))},h(100,de?`\uC804\uCCB4 4\uAC1C \uD56D\uBAA9 \uD1B5\uACFC (${ae} ms)`:`\uC77C\uBD80 \uD56D\uBAA9 \uC2E4\uD328 (${ae} ms)`),o.textContent=de?"ALL PASS":"FAILED",o.className=`verify-badge ${de?"pass":"fail"}`,a.innerHTML=Pe.map(Rt=>`
    <tr>
      <td class="verify-name">${Rt.name}</td>
      <td class="verify-expected">${Rt.expected}</td>
      <td class="verify-measured">${Rt.measured}</td>
      <td><span class="verify-pill ${Rt.pass?"pass":"fail"}">${Rt.pass?"PASS":"FAIL"}</span></td>
    </tr>
  `).join(""),l.textContent=`window.__verify.done = true \xB7 \uAC80\uC99D \uC18C\uC694 ${ae}ms \xB7 \uB3C4\uC2DC \uAC74\uBB3C ${n.buildings.length}\uAC1C`,c.style.display="inline-flex",c.addEventListener("click",()=>{i.remove()}),window.__verify}var gu=He(()=>{ti();er();yo();nr()});var pg=bu(()=>{ti();xo();yo();eu();au();ou();uu();du();fu();pu();gu();var _u={financial:{x:25,z:35,minY:64,yaw:0},redev:{x:640,z:-120,minY:48,yaw:-.6},harbor:{x:60,z:640,minY:22,yaw:Math.PI},midtown:{x:-640,z:-40,minY:48,yaw:1.2}};function fg(n,t){let e=n.queryXZ(t.x-140,t.x+140,t.z-140,t.z+140),i=null,s=1/0;for(let a of e){if(a.w<12||a.d<12||a.maxY<t.minY||n.getSupportHeightAt(a.cx,a.cz)>a.maxY+.2||n.getBuildingPenetration(a.cx,a.maxY+2.5,a.cz,-3.5).depth>0)continue;let o=Math.hypot(a.cx-t.x,a.cz-t.z);o<s&&(s=o,i=a)}if(i){let a=t.yaw,o=-1,l=[t.yaw,0,Math.PI*.5,-Math.PI*.5,Math.PI];for(let c of l){let h=n.raycast(i.cx,i.maxY+4,i.cz,-Math.sin(c),0,-Math.cos(c),180,i.id,1),u=h?h.dist:180;u>o&&(o=u,a=c)}return{x:i.cx,y:i.maxY+1.1,z:i.cz,yaw:a}}let r=n.getSupportHeightAt(t.x,t.z);return{x:t.x,y:Math.max(t.minY,r+2),z:t.z,yaw:t.yaw}}var Zl=class{constructor(){let t=new URLSearchParams(window.location.search);this.isDemo=t.get("demo")==="1",this.isVerify=t.get("verify")==="1",this.startWithF3=t.get("debug")==="1";let e=parseInt(t.get("seed")||"",10);this.seed=Number.isFinite(e)?e:Ve.DEFAULT_SEED,this.stageEl=document.getElementById("stage"),this.uiRoot=document.getElementById("ui-root"),this.audio=new lo,this._initWorld(this.seed),this.ui=new fo(this.uiRoot,{onStartPlay:()=>{if(this.audio.unlock(),this.input.requestPointerLock(),this.player.state===j.GROUND||this.player.speed<2){let i=this.player.facingYaw;this.chaseCam.yaw=i,this.chaseCam.pitch=-.1,this.player.vy=11.5,this.player.vx=-Math.sin(i)*17,this.player.vz=-Math.cos(i)*17,this.player.grounded=!1,this.player.state=j.AIR}},onSelectDistrict:i=>{this.audio.unlock(),this.isDemo=!1,this.ui.setDemoModeUI(!1),this.courses.startFreeRoam(),this._spawnInDistrict(i),this.input.requestPointerLock()},onSelectCourse:i=>{this.audio.unlock(),this.isDemo=!1,this.ui.setDemoModeUI(!1),this.courses.startCourse(i,this.player,this.chaseCam),this.input.requestPointerLock()},onRestart:()=>{this._handleRestart()},onChangeSeed:i=>{this._rebuildCity(i)},onToggleMute:()=>{let i=this.audio.toggleMute();this.ui.setMuteLabel(i)},onMenuOpened:()=>{this.input.exitPointerLock(),this.ui.populateCourses(this.courses.courses,i=>this.courses.getBestTime(i),this.city.seed)},onMenuClosed:()=>{!this.isDemo&&!this.isVerify&&this.ui.startDismissed&&this.input.requestPointerLock()}}),this.input=new ho(this.renderer.renderer.domElement,{onUserGesture:()=>this.audio.unlock(),onToggleTelemetry:()=>this.ui.toggleTelemetry(),onToggleMenu:()=>{this.isVerify||(this.ui.dismissStart(),this.ui.setMenuOpen(!this.ui.menuOpen))},onRestart:()=>this._handleRestart(),onToggleMute:()=>{let i=this.audio.toggleMute();this.ui.setMuteLabel(i)},onToggleHelp:()=>this.ui.toggleHelp(),shouldRequestPointerLock:()=>!this.ui.menuOpen&&this.ui.startDismissed&&!this.isDemo&&!this.isVerify}),window.addEventListener("resize",()=>{let i=window.innerWidth,s=window.innerHeight;this.chaseCam.resize(i,s),this.renderer.resize(i,s)}),this.startWithF3&&this.ui.toggleTelemetry(),window.__game=this,this.isVerify?(this.ui.dismissStart(),this.chaseCam.update(1/60,this.player,!0),this.renderer.update(1/60,this.player,this.chaseCam),this.renderer.render(this.chaseCam.camera),mu(this.city,this.uiRoot)):this.isDemo&&(this.ui.setDemoModeUI(!0),this.demoBot.initPlayer(this.player,this.chaseCam)),this.lastTime=performance.now(),this._loop=this._loop.bind(this),requestAnimationFrame(this._loop)}_initWorld(t){this.city=new ir(t),this.player=new mn(this.city),this.chaseCam=new ro(this.city,window.innerWidth/Math.max(1,window.innerHeight)),this.stageEl.innerHTML="",this.renderer=new oo(this.stageEl,this.city),this.courses=new co(this.city),this.demoBot=new uo(this.city),this._spawnInDistrict("financial")}_rebuildCity(t){this.seed=t>>>0,this._initWorld(this.seed),this.ui.populateCourses(this.courses.courses,e=>this.courses.getBestTime(e),this.city.seed)}_spawnInDistrict(t){let e=_u[t]||_u.financial,i=fg(this.city,e);this.player.reset(i.x,i.y,i.z,i.yaw),this.chaseCam.reset(i.yaw,-.14)}_handleRestart(){if(this.isDemo){this.demoBot.initPlayer(this.player,this.chaseCam);return}this.courses.active?this.courses.restartCourse(this.player,this.chaseCam):this._spawnInDistrict("financial")}_loop(t){requestAnimationFrame(this._loop);let e=Math.min(.05,Math.max(.001,(t-this.lastTime)/1e3));if(this.lastTime=t,this.isVerify){this.renderer.update(e,this.player,this.chaseCam),this.renderer.render(this.chaseCam.camera);return}if(this.ui.menuOpen||!this.ui.startDismissed&&!this.isDemo){this.chaseCam.yaw+=e*.16,this.chaseCam.update(e,this.player,!1),this.renderer.update(e,this.player,this.chaseCam,this.courses.getState(),null),this.renderer.render(this.chaseCam.camera),this.ui.update(e,this.player,this.courses.getState(),null);return}let i;if(this.isDemo)i=this.demoBot.computeInput(e,this.player,this.chaseCam);else{let a=this.input.poll(e,this.player.ropeActive);this.chaseCam.applyLookDelta(a.lookX,a.lookY);let o=this.chaseCam.getAimDirection();i={moveX:a.moveX,moveZ:a.moveZ,aimX:o.x,aimY:o.y,aimZ:o.z,camYaw:this.chaseCam.yaw,grapple:a.grapple,reel:a.reel,jump:a.jump,dash:a.dash,dive:a.dive}}this.player.step(e,i);for(let a=0;a<this.player.events.length;a++){let o=this.player.events[a];this.audio.handleEvent(o),o.type==="airDash"&&this.renderer.triggerDashEffect(this.player)}this.player.events.length=0;let s=this.courses.update(e,this.player,this.audio);this.chaseCam.update(e,this.player,this.isDemo);let r=this.courses.getState();this.renderer.update(e,this.player,this.chaseCam,r,s),this.renderer.character.footstepTriggered&&this.audio.playFootstep(this.player.state===j.WALL_RUN),this.audio.update(this.player,this.chaseCam.roll),this.renderer.render(this.chaseCam.camera),this.ui.update(e,this.player,r,this.isDemo?window.__demo:null)}};window.addEventListener("DOMContentLoaded",()=>{new Zl})});pg();})();
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2026 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
