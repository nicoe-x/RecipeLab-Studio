/* Local input colour conversion and image-motion estimation. No network services. */
(function(root){
  function inv(m){var a=m[0],b=m[1],c=m[2],d=m[3],e=m[4],f=m[5],g=m[6],h=m[7],i=m[8],det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);return [(e*i-f*h)/det,(c*h-b*i)/det,(b*f-c*e)/det,(f*g-d*i)/det,(a*i-c*g)/det,(c*d-a*f)/det,(d*h-e*g)/det,(b*g-a*h)/det,(a*e-b*d)/det];}
  function mv(m,v){return [m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];}
  function rgbXYZ(prim){var m=[];for(var row=0;row<3;row++)for(var j=0;j<3;j++){var x=prim[j*2],y=prim[j*2+1];m.push(row===0?x/y:row===1?1:(1-x-y)/y);}var s=mv(inv(m),[.3127/.329,1,(1-.3127-.329)/.329]);return m.map(function(x,k){return x*s[k%3];});}
  var to709=inv(rgbXYZ([.64,.33,.30,.60,.15,.06]));
  var gamut={sgamut:rgbXYZ([.73,.28,.14,.855,.10,-.05]),sgamut3:rgbXYZ([.73,.28,.14,.855,.10,-.05]),cine:rgbXYZ([.766,.275,.225,.8,.089,-.087])};
  function decode(v,profile,range){
    var cv=range==='code'?v:(v*876+64)/1023;
    if(profile==='slog3')return cv>=171.2102946929/1023?Math.pow(10,(cv*1023-420)/261.5)*.19-.01:(cv*1023-95)*.01125/(171.2102946929-95);
    var full=range==='code'?(v*1023-64)/876:v;
    return (full>=.03000122285?Math.pow(10,(full-.646596)/.432699)-.037584:(full-.03000122285)/5)*.9*219/155;
  }
  function convert(r,g,b,s){if(!s.inputGamma||s.inputGamma==='none')return [r,g,b];
    var lin=[r,g,b].map(function(v){return decode(v,s.inputGamma,s.inputRange||'expanded')*Math.pow(2,((s.exposure||0)/100)*2.2);});
    var out=mv(to709,mv(gamut[s.inputGamut]||gamut.cine,lin));
    return out.map(function(v){v=Math.max(0,v);return Math.max(0,Math.min(1,v<.018?4.5*v:1.099*Math.pow(v,.45)-.099));});
  }
  function metadata(text){
    if(!text||text.length>8*1024*1024)return {gamma:null,gamut:null};
    function field(key){var escaped=key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      var m=text.match(new RegExp('<(?:[\\w-]+:)?'+escaped+'\\b[^>]*(?:value|name)=["\x27]([^"\x27]+)','i'))||text.match(new RegExp('name=["\x27]'+escaped+'["\x27][^>]*value=["\x27]([^"\x27]+)','i'))||text.match(new RegExp('<(?:[\\w-]+:)?'+escaped+'\\b[^>]*>([^<]+)<','i'));return m?m[1].toLowerCase():'';}
    var g=field('CaptureGammaEquation'),p=field('CaptureColorPrimaries');
    return {gamma:/s[-_ ]?log3/.test(g)?'slog3':/s[-_ ]?log2/.test(g)?'slog2':null,gamut:/gamut3[-_. ]?cine/.test(p)?'cine':/gamut3/.test(p)?'sgamut3':/gamut/.test(p)?'sgamut':null};
  }
  async function inspect(file){var chunks=[],count=0;
    async function boxes(start,end,depth){if(depth>8)return;var pos=start;
      while(pos+8<=end&&count++<20000){var h=new DataView(await file.slice(pos,pos+16).arrayBuffer());if(h.byteLength<8)return;var n=h.getUint32(0),t=String.fromCharCode(h.getUint8(4),h.getUint8(5),h.getUint8(6),h.getUint8(7)),hdr=8;
        if(n===1){if(h.byteLength<16)return;n=h.getUint32(8)*4294967296+h.getUint32(12);hdr=16;}if(n===0)n=end-pos;if(n<hdr||pos+n>end)return;
        if(['moov','trak','mdia','minf','stbl','udta','meta'].indexOf(t)>=0)await boxes(pos+hdr+(t==='meta'?4:0),pos+n,depth+1);
        else if(['uuid','xml ','XMP_'].indexOf(t)>=0&&n<4*1024*1024)chunks.push(new TextDecoder().decode(await file.slice(pos+hdr,pos+n).arrayBuffer()));
        pos+=n;
      }
    }await boxes(0,file.size,0);return metadata(chunks.join('\n'));
  }
  function median(a){if(!a.length)return 0;a=a.slice().sort(function(x,y){return x-y;});return a[Math.floor(a.length/2)];}
  function motion(prev,cur,w,h){
    var points=[],p=2,search=10;
    for(var y=15;y<h-15;y+=8)for(var x=15;x<w-15;x+=8){var k=y*w+x,score=Math.abs(prev[k+1]-prev[k-1])+Math.abs(prev[k+w]-prev[k-w]);if(score>24)points.push({x:x,y:y,score:score});}
    points.sort(function(a,b){return b.score-a.score;});points=points.slice(0,48);var matches=[];
    points.forEach(function(pt){var best=1e9,bx=0,by=0;
      for(var dy=-search;dy<=search;dy++)for(var dx=-search;dx<=search;dx++){var err=0;for(var yy=-p;yy<=p;yy++)for(var xx=-p;xx<=p;xx++)err+=Math.abs(prev[(pt.y+yy)*w+pt.x+xx]-cur[(pt.y+dy+yy)*w+pt.x+dx+xx]);if(err<best){best=err;bx=dx;by=dy;}}
      if(best/25<35)matches.push({x:pt.x-w/2,y:pt.y-h/2,u:pt.x+bx-w/2,v:pt.y+by-h/2,dx:bx,dy:by});
    });
    var dx=median(matches.map(function(p){return p.dx;})),dy=median(matches.map(function(p){return p.dy;}));
    var inliers=matches.filter(function(p){return Math.hypot(p.dx-dx,p.dy-dy)<3;});
    if(inliers.length<6)return {dx:0,dy:0,a:0,confidence:0};
    var mx=0,my=0,mu=0,mv2=0;inliers.forEach(function(p){mx+=p.x;my+=p.y;mu+=p.u;mv2+=p.v;});var n=inliers.length;mx/=n;my/=n;mu/=n;mv2/=n;
    var dot=0,cross=0;inliers.forEach(function(p){dot+=(p.x-mx)*(p.u-mu)+(p.y-my)*(p.v-mv2);cross+=(p.x-mx)*(p.v-mv2)-(p.y-my)*(p.u-mu);});
    var a=Math.max(-.06,Math.min(.06,Math.atan2(cross,dot))),c=Math.cos(a),s=Math.sin(a);
    return {dx:mu-c*mx+s*my,dy:mv2-s*mx-c*my,a:a,confidence:inliers.length/Math.max(1,points.length)};
  }
  function smoothTrack(samples,w,h,strength){var result=[],zoom=1;
    samples.forEach(function(p,i){var x=0,y=0,a=0,total=0;for(var j=Math.max(0,i-5);j<=Math.min(samples.length-1,i+5);j++){if(samples[j].segment!==p.segment)continue;var weight=Math.exp(-Math.pow((j-i)/2.5,2)/2);x+=samples[j].x*weight;y+=samples[j].y*weight;a+=samples[j].a*weight;total+=weight;}
      var q={t:p.t,segment:p.segment,x:(x/total-p.x)/w*strength,y:(y/total-p.y)/h*strength,a:(a/total-p.a)*strength};result.push(q);
      zoom=Math.max(zoom,(Math.cos(q.a)+h/w*Math.abs(Math.sin(q.a)))/Math.max(.05,1-2*Math.abs(q.x)),(Math.cos(q.a)+w/h*Math.abs(Math.sin(q.a)))/Math.max(.05,1-2*Math.abs(q.y)));
    });return {samples:result,zoom:zoom+0.02};
  }
  function at(track,t){var a=track.samples;if(!a||!a.length)return {x:0,y:0,a:0};var lo=0,hi=a.length-1;while(lo+1<hi){var m=(lo+hi)>>1;if(a[m].t<t)lo=m;else hi=m;}var p=a[lo],q=a[hi];if(p.segment!==q.segment)return {x:0,y:0,a:0};var f=Math.max(0,Math.min(1,(t-p.t)/Math.max(.001,q.t-p.t)));return {x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f,a:p.a+(q.a-p.a)*f};}
  root.RLVideo={decode:decode,convert:convert,metadata:metadata,inspect:inspect,motion:motion,smoothTrack:smoothTrack,at:at};
})(typeof window!=='undefined'?window:globalThis);
