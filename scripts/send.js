// Runs on GitHub Actions every 5 minutes: sends due reminders via FCM. Free (no Firebase Blaze needed).
const admin=require("firebase-admin");
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore(),QC={};
async function quiet(uid){if(!(uid in QC)){const d=await db.doc("users/"+uid+"/meta/settings").get();QC[uid]=d.exists?d.data():null}return QC[uid]}
(async()=>{
  const snap=await db.collection("reminders").where("at","<=",Date.now()).limit(200).get();
  for(const d of snap.docs){
    const r=d.data(),st=await quiet(r.uid);
    if(st&&/^\d\d:\d\d$/.test(st.qs||"")&&/^\d\d:\d\d$/.test(st.qe||"")){
      const t=new Date(Date.now()+19800000),now=t.getUTCHours()*60+t.getUTCMinutes();
      const s=+st.qs.slice(0,2)*60+ +st.qs.slice(3),e=+st.qe.slice(0,2)*60+ +st.qe.slice(3);
      if(s<e?(now>=s&&now<e):(now>=s||now<e)){await d.ref.update({at:Date.now()+((e-now+1440)%1440||1)*60000});continue}
    }
    const ts=await db.collection("users/"+r.uid+"/tokens").get(),tokens=ts.docs.map(x=>x.id);
    if(tokens.length){
      const res=await admin.messaging().sendEachForMulticast({tokens,data:{title:"VELPRAKASH AI",body:String(r.text).slice(0,200),taskId:String(r.taskId),kind:String(r.kind)}});
      res.responses.forEach((x,i)=>{const c=(x.error&&x.error.code)||"";if(!x.success&&/not-registered|invalid/.test(c))ts.docs[i].ref.delete()});
    }
    await d.ref.delete();
  }
  console.log("done",snap.size);
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
