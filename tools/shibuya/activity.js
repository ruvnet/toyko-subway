// Coordinates in the same east / south frame as city.json. Traffic and
// timing are illustrative. No live traffic, location data or network calls.
export function activity(T, scene) {
  let seed = 306;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const cube = new T.BoxGeometry(), crown = new T.IcosahedronGeometry(1, 0);
  const baseY=.035, pole = new T.CylinderGeometry(1,1,1,7,1,true);
  const wheel=new T.CylinderGeometry(1,1,1,12).rotateZ(Math.PI/2);
  const cone=new T.CylinderGeometry(.72,1,1,6,1,false);
  // Ring loft for rounded sheet metal, stitched windscreen and roof.
  function loft(rings) {
    const xyz=[], idx=[];
    for (const [i,[y,w,front,back,r]] of rings.entries()){
      const b=i*8;
      xyz.push(-w+r,y,front, w-r,y,front, w,y,front-r, w,y,back+r,
        w-r,y,back, -w+r,y,back, -w,y,back+r,-w,y,front-r);
      if(i)for(let j=0;j<8;j++) {
        const k=b+j,l=b+(j+1)%8;
        idx.push(k-8,l-8,l, k-8,l,k);
      }
    }
    const b=xyz.length/3-8;
    for(let j=1;j<7;j++)idx.push(b,b+j,b+j+1);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const material = new T.MeshBasicMaterial({ vertexColors: true });
  const tint = new T.Color(), pose = new T.Object3D();
  // Bake each model into one unlit, directionally shaded mesh. Dimensions
  // are in metres. Instance colors are only written when the sky changes.
  function model(name, parts, count, moving = false) {
    const xyz=[], rgb=[], idx=[];
    for (const [x,y,z,w,h,d,color,g=cube] of parts) {
      const base=xyz.length/3, p=g.attributes.position, n=g.attributes.normal;
      tint.set(color);
      for(let i=0; i<p.count; i++) {
        xyz.push(x+w*p.getX(i), y+h*p.getY(i), z+d*p.getZ(i));
        const f=.63+.36*n.getY(i)+.19*n.getX(i)-.10*n.getZ(i);
        rgb.push(f*tint.r,f*tint.g,f*tint.b);
      }
      for(let j=0; j<(g.index?.count ?? p.count); j++) idx.push(base+(g.index ? g.index.getX(j) : j));
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setIndex(idx);
    const mesh=new T.InstancedMesh(geo, material, count);
    mesh.name='Shibuya '+name;
    if(moving) {
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      // Moving objects may leave the first frame's bounds.
      mesh.frustumCulled=false;
    }
    scene.add(mesh);
    return mesh;
  }
  function place(mesh, i, x, y, z, yaw, scale=1, pitch=0) {
    pose.position.set(x,y,z); pose.scale.setScalar(scale);
    pose.rotation.set(pitch,yaw,0,'YXZ'); pose.updateMatrix(); mesh.setMatrixAt(i,pose.matrix);
  }
  const crossing=[
    [14.1,13.7,-3.4,-13.1,36], [4.7,-19.1,19.4,-16.1,14],
    [-23.3,-11.4,-26.7,5.9,14], [23,12.5,25.3,-3.8,14], [-18.4,15.1,9.6,20.9,22]
  ];
  const coats=[0x6c7194,0xe88265,0x8cc9d8,0xedb369,0xffdfbf,0xe9e4fa,0x638db4,0xa097ca,0x5b6779,0x859491];
  const people=[];
  for(const [x,z,u,v,count] of crossing){
    const len=Math.hypot(u-x,v-z), dx=(u-x)/len, dz=(v-z)/len;
    for(let i=0;i<count;i++){
      const side=i%2?1:-1, band=(i>>1)%4, row=i>>3;
      const cross=side*(.4+band*.72+.22*rand()), wait=.85+row*.86+.35*rand();
      const start=side>0?-wait:len+wait;
      people.push({
        x:x+dx*start-dz*cross, z:z+dz*start+dx*cross,
        dx:dx*side*(len+wait*2), dz:dz*side*(len+wait*2), yaw:Math.atan2(dx*side,dz*side),
        delay:.1+row*1.24+rand()*.92, duration:7.55+len*.04+rand()*.38,
        color:coats[Math.floor(rand()*coats.length)], size:.88+rand()*.21, stride:6.2+rand()*1.9
      });
    }
  }

  const crowd=model('pedestrians',[
    [0,1.09,0,.244,.69,.165,0xffffff,cone],
    [0,1.35,0,.262,.15,.166,0xffffff,crown],
    [0,1.58,.015,.157,.2,.16,0xffedd8,crown],
    [0,1.66,-.02,.16,.16,.155,0x3b313a,crown],
    [-.227,1.154,.062,.064,.494,.075,0xd6d9e1,pole],
    [.227,1.154,-.058,.064,.494,.075,0xe3e7ea,pole]
  ], people.length,true);
  const body=loft([[.18,.82,2.1,-2.1,.23],[.37,.91,2.25,-2.21,.22],
    [.7,.925,2.24,-2.21,.23],[.83,.88,2.1,-2.18,.22],[.96,.851,1.37,-1.89,.17]]);
  const roof=loft([[1.438,.701,.647,-1.291,.13],[1.494,.685,.602,-1.25,.19],[1.521,.56,.483,-1.105,.2]]);
  const glass=loft([[.951,.84,1.35,-1.872,.165],[1.355,.734,.788,-1.457,.15],[1.45,.701,.64,-1.29,.128]]);
  const car=model('taxis',[
    [0,0,0,1,1,1,0xffffff,body],[0,0,0,1,1,1,0xf3f7ff,roof],
    ...[-1,1].flatMap(s=>[
      [.784*s,1.204,-.156,.12,.504,.078,0xe7eef6],
      [.945*s,1.04,.892,.137,.08,.11,0xbad2ea,crown]
    ])
  ],12,true);
  const trim=model('taxi details',[
    [0,0,0,1,1,1,0x36536b,glass],
    [0,1.58,0,.51,.14,.24,0xffc845],[0,1.65,0,.39,.048,.2,0xffffef],
    [0,.572,2.248,.746,.256,.065,0x101c27],[0,.413,2.26,.319,.139,.078,0xd3e4dd],
    [0,.562,-2.221,.34,.182,.058,0x2e6757],[0,.354,-2.198,1.49,.072,.056,0x887b9d],
    ...[-1,1].flatMap(s=>[
      [.637*s,.708,2.226,.44,.176,.104,0xfffcef],[.65*s,.73,-2.202,.429,.181,.079,0xff213e],
      [.921*s,.574,.015,.024,.082,2.44,0xcab785],
      [.92*s,.79,.09,.023,.044,.191,0xf8faf6],[.92*s,.79,-1.04,.023,.044,.191,0xf8faf6],
      ...[-1,1].flatMap(w=>[
        [.846*s,.33,w*1.449,.19,.323,.323,0x151721,wheel],
        [.94*s,.33,w*1.449,.026,.205,.205,0xa7b3c1,wheel],
        [.957*s,.33,w*1.449,.016,.095,.095,0x495063,wheel]
      ])
    ])
  ],car.count,true);
  const limbs=model('walking strides',[
    [0,-.211,0,.084,.423,.099,0x475067,pole],
    [0,-.576,-.018,.063,.375,.081,0x31384d,pole],
    [0,-.76,.042,.136,.105,.256,0x272936]
  ],2*people.length,true);
  const canopy=new T.SphereGeometry(1,10,3,0,Math.PI*2,0,Math.PI*.438);
  const umbrella=model('umbrellas',[
    [0,1.807,.13,.508,.267,.508,0xffffff,canopy],
    [0,2.071,.13,.023,.119,.023,0x282938,pole],[0,1.679,.13,.02,.641,.02,0x332732,pole]
  ],Math.ceil(people.length*.7),true);
  const road=[[-125,-22.8],[-108,-14.5],[-98.9,-5.3],[-88.7,-3],[-82.8,-4.2],[-70.9,-6],
    [-63.8,-6.6],[-55.7,-6.7],[-49.6,-6.5],[-37.6,-5.1],[-25,-2.8],[6.5,2],[27.9,4],
    [40.2,5],[53.3,5.7],[85.1,5.3],[149.5,-1.3],[169,-4.5]];
  const trees=[[-20,-23],[-35,-21],[-43,-17],[-56,-17],[-74,-16],[-84,-14],
    [-17,36],[-20,46],[-21,53],[-9,19],[-7,34],[-29,10],[-33,10],[3,55],
    [8,60],[18,54],[23,45],[25,37],[32,28],[40,26],[42,16],[21,-27],[24,-37],[26,-48]];

  const leaves=[0xa6b958,0x72983e,0x789857,0xa1b34a,0x55865f,0x356751];
  const tree=model('trees',[
    [0,1.52,0,.148,3.04,.148,0x695854,pole],
    [.45,2.68,0,.092,1.32,.092,0x78624c,pole.clone().rotateZ(-.69)],
    [-.42,2.63,0,.095,1.42,.095,0x766152,pole.clone().rotateZ(.69)],
    [0,3.63,0,1.89,1.57,1.84,0x447a59,crown],
    ...Array.from({length:23},(_,i)=>{
      const yaw=i*2.4, h=i/23, radius=1.63*Math.sqrt(1-h), rad=.48+rand()*.45;
      return [radius*Math.cos(yaw),3.11+h*2.18+rand()*.32,radius*Math.sin(yaw),rad,rad*.92,rad,
        leaves[Math.min(5,Math.floor((1-h)*3+rand()*3))],crown];
    })
  ],trees.length);
  const treeScales=trees.map(()=>.77+.55*rand());
  trees.forEach(([x,z],i)=>place(tree,i,x,baseY,z,i*2.39,treeScales[i]));
  const lights=[[-32,-10],[-32,6],[-47,-16],[-47,6],[-63,-16],[-63,5],[-78,-15],[-78,5],
    [-19,12],[-11,-20],[3,-25],[21,-21],[29,-6],[31,15],[46,15],[60,15],
    [16,22],[26,32],[6,41],[20,57],[-8,44],[28,-52],[33,-74],[35,-98]];
  const lamp=model('street lights',[
    [0,2.95,0,.08,5.9,.08,0x929eae,pole],[0,.32,0,.16,.64,.16,0x485362,pole],[0,5.84,.69,.14,.14,1.5,0xc2d3eb],
    [0,5.75,1.43,.59,.3,.95,0xfff0c8]
  ],lights.length);
  lights.forEach(([x,z],i)=>place(lamp,i,x,0,z,Math.atan2(-x*.23,-z)));

  // Radial shadows and projected light. One alpha gradient mesh per blend
  // mode, no render targets, no additional light calculations on buildings.
  function footprint(name, count, glow) {
    const xy=[0,0,0], rgba=[1,1,1,1], idx=[], n=14;
    for(let j=0;j<2;j++){
      const radius=j?1:.52;
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n;
        xy.push(Math.cos(a)*radius,0,Math.sin(a)*radius);
        rgba.push(1,1,1,j?0:(glow?.39:.64));
        const k=1+i,l=1+(i+1)%n;
        if(!j)idx.push(0,l,k);
        else idx.push(k,l,k+n,l,l+n,k+n);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(xy,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
    geometry.setIndex(idx);
    const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
      blending:glow?T.AdditiveBlending:T.NormalBlending, fog:false});
    const mesh=new T.InstancedMesh(geometry,mat,count);
    mesh.name='Shibuya '+name;mesh.renderOrder=glow?2:1;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
    scene.add(mesh);
    return mesh;
  }
  function footprintAt(mesh,i,x,z,yaw,w,d){
    pose.position.set(x,baseY+.019,z);
    pose.scale.set(w,1,d);pose.rotation.set(0,yaw,0);pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
  }
  const shadow=footprint('shadows',people.length+car.count+tree.count,false);
  const glow=footprint('lights',lights.length+car.count*4,true);
  const shade=tint.set(0x0c0d1a);
  for(let i=0;i<shadow.count;i++)shadow.setColorAt(i,shade);
  lights.forEach(([x,z],i)=>{
    const yaw=Math.atan2(-x*.23,-z);
    footprintAt(glow,i,x+1.5*Math.sin(yaw),z+1.5*Math.cos(yaw),yaw,5.4,5.4);
    glow.setColorAt(i,tint.set(0xffce8d).multiplyScalar(.28));
  });
  for(let i=0;i<car.count*4;i++) glow.setColorAt(lights.length+i,tint.set(i%4<2?0xfff8eb:0xff1746));
  for(const g of [cube,crown,pole,wheel,cone,body,roof,glass,canopy])g.dispose();

  const colors=[0xfffafa,0x5c6581,0xffbc57,0xc1dbff,0x97a6b8,0xff8179,0xeffdff,0x8a9dbf,0xfff5de,0x617290,0x7de1bd,0xffea80];
  let day, rain;
  function update(seconds, daylight=false, wet=false) {
    if(rain!==wet || day!==daylight){
      rain=wet;
      glow.visible=!daylight||wet;
      glow.material.opacity=daylight?.092:wet?.51:.34;
      shadow.material.opacity=wet?.39:daylight?.44:.61;
      umbrella.visible=wet;
    }
    if(day!==daylight) {
      day=daylight;
      for(let i=0;i<people.length;i++) crowd.setColorAt(i,tint.set(people[i].color).multiplyScalar(day?1:.84));
      for(let i=0;i<car.count;i++) car.setColorAt(i,tint.set(colors[i]).multiplyScalar(day?1:.88));
      for(let i=0;i<tree.count;i++) tree.setColorAt(i,tint.set(day?0xffffff:0x7494bb));
      for(let i=0;i<umbrella.count;i++)umbrella.setColorAt(i,tint.set([0xd0e4ff,0x4a526d,0xf57063,0xf5faff,0x8bb9cd,0x384169,0xd2b1cc,0x84b4bc,0x242536][i%9]));
      umbrella.instanceColor.needsUpdate=true;
      trees.forEach(([x,z],i)=>footprintAt(shadow,car.count+people.length+i,x+(day?1.5:0),z+.4,0,3*treeScales[i],2.7*treeScales[i]));
      tree.instanceColor.needsUpdate=car.instanceColor.needsUpdate=crowd.instanceColor.needsUpdate=true;
    }
    // Start mid scramble. The next round sends walkers back across.
    const clock=seconds+7, t=clock%36, reverse=Math.floor(clock/36)%2;
    let canopies=0;
    for(let i=0;i<people.length;i++) {
      const p=people[i], f=Math.min(1,Math.max(0,(t-p.delay)/p.duration)), k=reverse?1-f:f;
      const phase=f>0&&f<1?Math.sin(clock*p.stride+i):.127;
      const bob=.032*(1-phase*phase), x=p.x+k*p.dx,z=p.z+k*p.dz, yaw=p.yaw+(reverse?Math.PI:0);
      const dx=.103*p.size*Math.cos(yaw), dz=-.103*p.size*Math.sin(yaw);
      place(crowd,i,x,baseY+bob,z,yaw,p.size);
      const hip=baseY+bob+.773*p.size;
      place(limbs,i*2,x+dx,hip,z+dz,yaw,p.size,phase*.391);
      place(limbs,i*2+1,x-dx,hip,z-dz,yaw,p.size,-phase*.391);
      if(wet&&i%10<7)place(umbrella,canopies++,x,baseY+bob,z,yaw,p.size);
      footprintAt(shadow,i,x+(day?.31:.06),z+.06,day?1.38:yaw,.46*p.size,day?1.24:.65);

    }
    // Walkers finish before 15s. Both platoons wait until 16.5s, pass on
    // the left, then decelerate into their next queue after wrapping far away.
    const span=294, speed=11.8, ramp=2.4, run=span/speed+ramp;
    for(let i=0;i<car.count;i++) {
      const dir=i%2?-1:1, q=i>>1, a=(t+36-16.5-q*.45)%36;
      const dist= a<ramp?speed*a*a/(2*ramp):a<run-ramp?speed*(a-ramp/2):
        a<run?span-speed*(run-a)**2/(2*ramp):span;
      const x=((dir*(dist-34-q*6.35)+125+span)%span)-125;
      let j=1;
      while(j<road.length-1&&road[j][0]<x)j++;
      const l=road[j-1], r=road[j], slope=(r[1]-l[1])/(r[0]-l[0]), z=l[1]+slope*(x-l[0]);
      const cz=z-dir*1.82,yaw=Math.atan2(dir,dir*slope);
      place(car,i,x,baseY,cz,yaw); trim.setMatrixAt(i,pose.matrix);
      footprintAt(shadow,people.length+i,x,cz,yaw,1.62,3.22);
      const vx=Math.sin(yaw),vz=Math.cos(yaw);
      if(glow.visible)for(let n=0;n<4;n++){
        const front=n<2, w=n%2?.68:-.68, d=front?4.25:-2.74;
        footprintAt(glow,lights.length+i*4+n,x+vx*d+vz*w,cz+vz*d-vx*w,yaw+(front?w*.16:0),
          front?1.09:.58,front?(wet?4.7:3.29):(wet?2.13:1.1));
      }
    }
    if(wet)umbrella.instanceMatrix.needsUpdate=true;
    if(glow.visible)glow.instanceMatrix.needsUpdate=true;
    trim.instanceMatrix.needsUpdate=limbs.instanceMatrix.needsUpdate=shadow.instanceMatrix.needsUpdate=true;
    car.instanceMatrix.needsUpdate=crowd.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return update;
}
