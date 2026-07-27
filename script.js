const channel = new BroadcastChannel("tombola_channel");

let pool = [];
let mode = null;

function setMode(m){
  mode = m;
  document.getElementById("modeSelect").classList.add("hidden");
  document.getElementById(m).classList.remove("hidden");

  if(m === "controller") initController();
  if(m === "projector") initProjector();
}

/* COMPUTER ESTRAZIONE */
function initController(){
  pool = Array.from({length:90}, (_,i)=>i+1);

  drawBtn.onclick = () => {
    if(!pool.length) {
      alert("Numeri terminati!");
      return;
    }
    const i = Math.floor(Math.random()*pool.length);
    const n = pool.splice(i,1)[0];
    lastExtracted.textContent = n;
    channel.postMessage({ type:"number", value:n });
  };

  resetBtn.onclick = () => {
    pool = Array.from({length:90}, (_,i)=>i+1);
    lastExtracted.textContent = "--";
    channel.postMessage({ type:"reset" });
  };
}

/* ANNUNCI MANUALI */
function announce(text){
  channel.postMessage({ type:"announce", value:text });
}

/* COMPUTER PROIETTORE */
function initProjector(){
  const board = document.getElementById("board");

  for(let i=1;i<=90;i++){
    const d = document.createElement("div");
    d.className = "cell";
    d.id = "n"+i;
    d.textContent = i;
    board.appendChild(d);
  }

  channel.onmessage = e => {
    const msg = e.data;

    if(msg.type === "number"){
      fullscreenNumber.textContent = msg.value;
      fullscreenNumber.classList.add("show");

      setTimeout(()=>{
        fullscreenNumber.classList.remove("show");
        document.getElementById("n"+msg.value)
                .classList.add("estratto");
      },2200);
    }

    if(msg.type === "announce"){
      announcement.textContent = msg.value;
      announcement.style.display = "block";
      setTimeout(()=>{
        announcement.style.display = "none";
      },4000);
    }

    if(msg.type === "reset"){
      document.querySelectorAll(".cell")
        .forEach(c => c.classList.remove("estratto"));
    }
  };
}
