"""The brush filter the owner approved. Only the random seed became an argument."""
import cv2,numpy as np,sys
cv2.setNumThreads(1)
src,out=sys.argv[1:3];rng=np.random.default_rng(int(sys.argv[3]) if len(sys.argv)>3 else 3)
I=cv2.imread(src);h,w=I.shape[:2]
hsv=cv2.cvtColor(I,cv2.COLOR_BGR2HSV);hsv[...,1]=cv2.multiply(hsv[...,1],1.06);I=cv2.cvtColor(hsv,cv2.COLOR_HSV2BGR)
def brush(L,W):
    n=rng.random((W,1),np.float32);n=cv2.GaussianBlur(np.repeat(n,L,1)+.35*cv2.GaussianBlur(rng.random((W,L),np.float32),(0,0),3,sigmaY=.6)*3,(0,0),2,sigmaY=.7)
    n=(n-n.min())/(np.ptp(n)+1e-6)
    y,x=np.mgrid[-1:1:W*1j,-1:1:L*1j];e=np.abs(y)**3+np.abs(x+.06*np.sin(y*9))**6
    a=np.clip((1-e)*5,0,1)*np.clip(1.25-.55*n*np.clip(x+.6,0,1.6),0,1)
    return np.float32(a),np.float32(n)
B=[brush(96,32) for _ in range(12)]
g=cv2.cvtColor(I,cv2.COLOR_BGR2GRAY).astype('f4');g=cv2.GaussianBlur(g,(0,0),2)
gx,gy=cv2.Sobel(g,5,1,0),cv2.Sobel(g,5,0,1);b=lambda a:cv2.GaussianBlur(a,(0,0),7)
ang=.5*np.arctan2(2*b(gx*gy),b(gx*gx)-b(gy*gy))+np.pi/2
mag=np.sqrt(b(gx*gx+gy*gy))
C=np.empty((h,w,3),np.float32);C[:]=np.median(I[:60].reshape(-1,3),0);H=np.zeros((h,w),np.float32)
det=cv2.GaussianBlur(np.abs(cv2.Laplacian(g,5)),(0,0),4)
for W,thr in((52,0),(26,7),(13,8),(7,11),(4,15)):
    R=cv2.GaussianBlur(I,(0,0),W/5);D=cv2.GaussianBlur(np.abs(R.astype('f4')-C).sum(2),(0,0),W/4)
    st=max(2,int(W*.42));P=[(x,y) for y in range(0,h,st) for x in range(0,w,st)];rng.shuffle(P)
    for x,y in P:
        x=int(np.clip(x+rng.integers(-st//2,st//2+1),0,w-1));y=int(np.clip(y+rng.integers(-st//2,st//2+1),0,h-1))
        if D[y,x]<thr*2.2 : continue
        m=mag[y,x];th=ang[y,x]+rng.normal(0,.12) if m>1.2 else .5+.6*np.sin(x/170+y/230)+rng.normal(0,.3)
        L=W*(3.0 if m<14 else 2.5)*rng.uniform(.8,1.2)
        a,n=B[rng.integers(12)];c=R[y,x].astype('f4')*(1+rng.normal(0,.022))+rng.normal(0,2.2,3)
        q=int(L*.6+W*.6)+2;x0,x1,y0,y1=max(0,x-q),min(w,x+q),max(0,y-q),min(h,y+q)
        s,t=np.cos(th),np.sin(th);A=np.float32([[s*L/96,-t*W/32,0],[t*L/96,s*W/32,0]]);A[0,2]=x-x0-A[0,0]*48-A[0,1]*16;A[1,2]=y-y0-A[1,0]*48-A[1,1]*16
        sz=(x1-x0,y1-y0);aa=cv2.warpAffine(a,A,sz)*.93;nn=cv2.warpAffine(n,A,sz)
        C[y0:y1,x0:x1]+=(c*(1+.07*(nn[...,None]-.5))-C[y0:y1,x0:x1])*aa[...,None]
        H[y0:y1,x0:x1]+=(nn*min(W,14)/14+.3-H[y0:y1,x0:x1])*aa
l=cv2.GaussianBlur(H,(0,0),.8);e=cv2.Sobel(l,5,1,0)+cv2.Sobel(l,5,0,1)
pg=cv2.GaussianBlur(rng.normal(0,1,(h,w)).astype('f4'),(0,0),1.1)
C=C*(1+np.clip(e*.035,-.06,.06)+pg*.022)[...,None]
cv2.imwrite(out,np.clip(C,0,255).astype('u1'))
