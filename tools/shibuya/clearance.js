// Keep the camera and the near end of its sight line above nearby rooflines.
// Work in local metres. The unmodified input remains the user's orbit target.
const CELL = 40, BLEND = 16, PAD = 4

// Measured maxima from the daytime PLATEAU meshes. The map has different
// footprint boundaries, so use the higher roof in either mode.
const district = new Map([[579,52.2],[5,47.2],[582,30.5],[8,50.4],
  [520,26.4],[525,53.5],[527,53.5],[657,37.6],[665,50.8],[531,26.4],
  [1557,13.4],[534,39.5],[1558,15],[25,53.5],[31,42.5]])

function distanceSquared(p,x,z) {
  let nearest=Infinity, inside=false
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2) {
    const ax=p[j],az=p[j+1],bx=p[i],bz=p[i+1],dx=bx-ax,dz=bz-az
    if((az>z)!==(bz>z) && x<ax+dx*(z-az)/dz) inside=!inside
    const s=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)))
    const u=x-ax-s*dx,w=z-az-s*dz
    nearest=Math.min(nearest,u*u+w*w)
  }
  return inside?0:nearest
}

export function makeClearance(city) {
  const grid=new Map()
  for(const [i,[height,p]] of city.b.entries()) {
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
    for(let j=0;j<p.length;j+=2) {
      left=Math.min(left,p[j]);right=Math.max(right,p[j])
      top=Math.min(top,p[j+1]);bottom=Math.max(bottom,p[j+1])
    }
    const landmark=city.b.length===1647&&district.has(i)
    const roof=Math.max(height,landmark?district.get(i):0)+PAD
    const entry={roof,p,left,right,top,bottom,margin:landmark?4:1.6}
    for(let x=Math.floor((left-BLEND)/CELL);x<=Math.floor((right+BLEND)/CELL);x++) {
      for(let z=Math.floor((top-BLEND)/CELL);z<=Math.floor((bottom+BLEND)/CELL);z++) {
        const key=x*256+z
        if(!grid.has(key))grid.set(key,[])
        grid.get(key).push(entry)
      }
    }
  }
  let lift=0
  return (v,dt=0)=>{
    const pose={...v}
    const run=v.d*Math.cos(v.tilt),rise=v.d*Math.sin(v.tilt)
    const dx=run*Math.sin(v.yaw),dz=run*Math.cos(v.yaw)
    const span=Math.min(run*.34,36),steps=Math.ceil(span/5)
    let required=0
    // Probe from the eye inward, never all the way to the point of interest.
    for(let j=0;j<=steps;j++) {
      const t=1-(j*span/(steps*run||1))
      const x=v.x+dx*t,z=v.z+dz*t
      const entries=grid.get(Math.floor(x/CELL)*256+Math.floor(z/CELL))
      if(!entries)continue
      for(const b of entries) {
        const extra=(b.roof-v.y)/t-rise
        if(extra<=required || x<b.left-BLEND || x>b.right+BLEND ||
           z<b.top-BLEND || z>b.bottom+BLEND)continue
        const sq=distanceSquared(b.p,x,z)
        if(sq>=BLEND*BLEND)continue
        // A landmark can legitimately contain its own focus point.
        // Enforce roof clearance at the eye, not all along that line.
        if(j && v.x>=b.left && v.x<=b.right && v.z>=b.top && v.z<=b.bottom &&
           !distanceSquared(b.p,v.x,v.z))continue
        const u=Math.min(1,(BLEND-Math.sqrt(sq))/(BLEND-b.margin))
        required=Math.max(required,extra*u*u*(3-2*u))
      }
    }
    // Always apply the hard floor immediately. Ease back down after a turn,
    // skipping the temporal tail for instant moves or reduced motion.
    lift=dt>0 ? Math.max(required,lift*Math.exp(-9*dt)) : required
    if(lift<.002){lift=0;return pose}
    // Preserve horizontal position and aim. Changing tilt alone could swing
    // the camera back inside a different building.
    pose.d=Math.hypot(run,rise+lift)
    pose.tilt=Math.atan2(rise+lift,run)
    return pose
  }
}
