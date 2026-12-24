// 32-bit cells, low byte = material, next byte = grain, third = lifetime.
// The high byte only records a traversal mark for sideways / upward swaps.
typedef unsigned int U;
typedef unsigned char B;
#define W 2048
#define H 1024
#define N (W*H)
#define CH 32
#define COLS (W/CH)
#define ROWS (H/CH)
enum { AIR, SAND, WATER, OIL, LAVA, ACID, STEAM, SMOKE, FIRE, WOOD, ICE, POWDER, METAL, VENOM, MOSS, ROCK, WALL, EMBER, CRYSTAL };
static U cells[N], cuts[32768], pops[4096], seed=1, stamp=0;
static int nc,np,activeCount;
static unsigned long long chunks[ROWS], live[ROWS];
static B density[32], kind[32], lifetime[32], residue[32], speed[32];
static U reaction[1024], reagents;
static inline U rnd(void){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return seed;}
static inline B mat(int p){return cells[p]&255;}
static inline int structural(int m){return m==WOOD||m==ICE||m==METAL||m==ROCK||m==CRYSTAL;}
static inline void wake(int p){
  int y=p/W, x=p%W, r=y>>5;
  unsigned long long m=1ull<<(x>>5);
  if((x&31)<=1)m|=m>>1;
  if((x&31)>=30)m|=m<<1;
  live[r]|=m;
  if((y&31)<=1 && r)live[r-1]|=m;
  if((y&31)>=30 && r<ROWS-1)live[r+1]|=m;
}
static inline U make(int m){
  if(!m)return 0;
  U a=rnd();
  return m|(a&0xff00)|((lifetime[m]?lifetime[m]-(a%((lifetime[m]>>1)+1)):0)<<16);
}
static inline void put(int p,int m){
  if((structural(mat(p))||mat(p)==WALL) && !structural(m) && nc<32768)cuts[nc++]=p;
  cells[p]=make(m);wake(p);
}
U *grid(){return cells;}
U *broken(){return cuts;}
U *blasts(){return pops;}
int getCuts(){int n=nc;nc=0;return n;}
int getBlasts(){int n=np;np=0;return n;}
void touch(int p){wake(p);}
void change(int p,int m){put(p,m);}
void init(U s){
  seed=s|1;nc=np=0;
  for(int i=0;i<N;i++)cells[i]=0;
  for(int i=0;i<ROWS;i++)live[i]=~0ull;
}
void define(int m,int k,int d,int t,int v,int product){kind[m]=k;density[m]=d;lifetime[m]=t;speed[m]=v;residue[m]=product;}
void rule(int a,int b,int x,int y,int chance,int boom){
  reagents|=1u<<a;
  reaction[(a<<5)+b]=x|(y<<8)|(chance<<16)|(boom<<25);
}
static inline int react(int p,int q,int a){
  int b=mat(q);
  U rule=reaction[(a<<5)+b];
  if(!rule)return 0;
  if((rnd()&255)>=((rule>>16)&511)){wake(p);return 0;}
  if(a!=(rule&255))put(p,rule&255);
  if(b!=((rule>>8)&255))put(q,(rule>>8)&255);
  if(!structural(a)&&structural(mat(p))&&nc<32768)cuts[nc++]=p;
  if(!structural(b)&&structural(mat(q))&&nc<32768)cuts[nc++]=q;
  if((rule>>25)&&np<4096)pops[np++]=q;
  return 1;
}
static inline int swap(int p,int q,U cell){
  cells[p]=cells[q];cells[q]=(cell&0xffffff)|stamp;
  wake(p);wake(q);
  return 1;
}
static inline int sink(int p,int d){
  int b=mat(p);
  return !b || (density[b]<d && kind[b]!=1);
}
static inline void step(int p){
  U cell=cells[p];
  int a=cell&255,k=kind[a];
  if(!k)return;
  if((cell&0xff000000)==stamp){wake(p);return;}
  if(lifetime[a]){
    if(!(cell&0xff0000)){
      put(p,a==FIRE && (rnd()&3)?AIR:residue[a]);return;
    }
    cells[p]=cell-=65536;wake(p);
  }
  U r=rnd();
  int sign=(r&256)?1:-1;
  if((reagents>>a)&1){
    if(react(p,p+sign,a)||react(p,p-W,a)||react(p,p-sign,a)||react(p,p+W,a))return;
  }
  if(k==4)return;
  if(speed[a] && (r&speed[a])){
    if(!mat(p+W)||!mat(p+W+1)||!mat(p+W-1)||!mat(p-1)||!mat(p+1))wake(p);
    return;
  }
  int d=density[a];
  if(k==3){ // buoyant gas
    int u=p-W;
    if(mat(u)==AIR || kind[mat(u)]==2){swap(p,u,cell);return;}
    if(!mat(u+sign)){swap(p,u+sign,cell);return;}
    if(!mat(u-sign)){swap(p,u-sign,cell);return;}
    if((r&6)&&!mat(p+sign))swap(p,p+sign,cell);
    return;
  }
  int f=p+W;
  if(sink(f,d)){swap(p,f,cell);return;}
  if(sink(f+sign,d)){swap(p,f+sign,cell);return;}
  if(sink(f-sign,d)){swap(p,f-sign,cell);return;}
  if(k==1)return;
  // Move a volume through a contiguous run of the same fluid. Equal-height
  // neighbours are left alone unless there is a pressure head or a drop.
  int head=mat(p-W)==a,reach=a==LAVA?6:head&&p>=2*W&&mat(p-2*W)!=a?192:5;
  if(!head&&mat(p-W)!=AIR)return;
  for(int j=0;j<2;j++,sign=-sign){
    int q=p+sign;
    if(head){
      for(int i=1;i<reach && mat(q)==a;i++)q+=sign;
    }
    if(!sink(q,d))continue;
    if(!mat(q)){
      int dist=a==LAVA?1:7;
      for(int i=1;i<dist && !sink(q+W,d) && !mat(q+sign);i++)q+=sign;
    }
    if(sink(q+W,d)||head){swap(p,q,cell);return;}
  }
}
int tick(){
  stamp=(stamp+0x1000000u);
  if(!stamp)stamp=0x1000000;
  activeCount=0;
  for(int r=0;r<ROWS;r++){chunks[r]=live[r];live[r]=0;activeCount+=__builtin_popcountll(chunks[r]);}
  for(int r=ROWS-1;r>=0;r--){
    if(!chunks[r])continue;
    int top=r*CH+!r;
    for(int y=(r+1)*CH-1-(r==ROWS-1);y>=top;y--){
      int dir=rnd()&1;
      unsigned long long mask=chunks[r];
      while(mask){
        int c=dir?__builtin_ctzll(mask):63-__builtin_clzll(mask);
        mask^=1ull<<c;
        int p=y*W+c*CH+(c==0),end=y*W+c*CH+CH-(c==COLS-1);
        if(dir){for(int i=p;i<end;i++)if(cells[i])step(i);}
        else {for(int i=end-1;i>=p;i--)if(cells[i])step(i);}
      }
    }
  }
  return activeCount;
}
