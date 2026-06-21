// Minimal game engine for MTG Mini (5 colour 40-card decks)
const DECKS = {
  white: buildColorDeck('white'),
  blue: buildColorDeck('blue'),
  black: buildColorDeck('black'),
  red: buildColorDeck('red'),
  green: buildColorDeck('green'),
};

// Each deck: 18 lands, 22 spells (mix of creatures and simple spells)
function buildColorDeck(color){
  const cards = [];
  const namesByColor = {
    white: ['Valiant Protector','Sunlit Paladin','Aegis Knight','Pureheart Cleric','Mantle of Dawn','Serene Captain','Guardian Herald','Marshaling Priest','Orderly Squire','Sanctum Acolyte','Dawnwatcher','Oathbound','Ward of Faith','Beaconwarden'],
    blue: ['Mindbender','Aether Scribe','Glimmershade','Fathom Sage','Tidecaller','Thoughtweaver','Mystic Archivist','Cloudreader','Illusionist','Arcane Lurker','Seeker of Depths','Temporal Adept','Wavebinder','Skyrift Scholar'],
    black: ['Gravebound','Nightreaver','Dread Summoner','Crypt Stalker','Soulrender','Vile Usurper','Dire Inquisitor','Pale Harvester','Grim Conscript','Rotfeeder','Shadowmire','Corpsewarden','Hexbound','Plagueborne'],
    red: ['Flamekin Berserker','Rubblebrand','Ashrunner','Blazecaller','Furyborn','Coalheart','Torchbearer','Riotist','Ignite Imp','Scorch Marauder','Cinder Hound','Pyrestep','Molten Vanguard','Wildspark'],
    green: ['Verdant Stalker','Ridgehoof','Brambleback','Thornspeaker','Grovewarden','Rootwarden','Wildstalker','Leafguard','Mosscaller','Sylvan Charger','Fernshade','Oakward','Greenwarden','Briarcaller']
  };
  // lands
  for(let i=0;i<18;i++) cards.push({id:`${capitalize(color)} Land ${i+1}`,type:'land',color});
  // creatures
  const names = namesByColor[color] || [];
  for(let i=0;i<14;i++){
    const name = names[i%names.length] + (i>=names.length?` ${i+1}`:'');
    cards.push({id:name,type:'creature',cost:Math.floor(Math.random()*3)+1,power:Math.floor(Math.random()*3)+1,toughness:Math.floor(Math.random()*3)+1,color});
  }
  // spells
  for(let i=0;i<8;i++) cards.push({id:`${capitalize(color)} Spell ${i+1}`,type:'spell',cost:Math.floor(Math.random()*3)+1,color});
  return cards;
}

function capitalize(s){return s.charAt(0).toUpperCase()+s.slice(1)}

function shuffle(arr){
  for(let i=arr.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]
  }
}

class PlayerState{
  constructor(name,deck){
    this.name=name;this.life=20;this.library=deck.slice();shuffle(this.library);
    this.hand=[];this.battlefield=[];this.graveyard=[];this.mana=0;this.maxMana=0;this.landsPlayed=0
  }
  draw(n=1){for(let i=0;i<n;i++) if(this.library.length) this.hand.push(this.library.pop())}
  draw(n=1){
    for(let i=0;i<n;i++){
      if(this.library.length) this.hand.push(this.library.pop());
      else { // decking loss: attempting to draw from empty library loses the game
        this.life = 0; // signal loss
      }
    }
  }
  playLand(card){
    if(this.landsPlayed>=1) return false; // one land per turn
    this.landsPlayed++;
    const idx=this.hand.indexOf(card); if(idx>=0) this.hand.splice(idx,1); this.battlefield.push({...card, tapped:false}); return true
  }
  availableMana(){
    // count untapped lands
    return this.battlefield.filter(c=>c.type==='land' && !c.tapped).length;
  }
  tapForMana(n){
    let need=n;
    for(const c of this.battlefield) if(need>0 && c.type==='land' && !c.tapped){c.tapped=true;need--;this.mana++}
    return need===0;
  }
  playCreature(card){
    const idx=this.hand.indexOf(card); if(idx<0) return false;
    if(this.mana<card.cost) return false; this.hand.splice(idx,1); this.mana-=card.cost; this.battlefield.push({...card,tapped:false}); return true
  }
}

const ui = {
  init(){
    this.deckSelect=document.getElementById('deckSelect');
    // populate deck select only if not already present (preserve static HTML options)
    if(this.deckSelect.options.length===0){
      Object.keys(DECKS).forEach(k=>{const o=document.createElement('option');o.value=k;o.textContent=k;o.selected=false;this.deckSelect.appendChild(o)});
      if(this.deckSelect.options.length>0) this.deckSelect.selectedIndex = 0;
    }
    document.getElementById('startBtn').addEventListener('click',()=>{ try{ game.start(this.deckSelect.value); }catch(err){ console.error(err); ui.log('Failed to start: '+err.message); } });
    document.getElementById('drawBtn').addEventListener('click',()=>{game.playerDrawStep();ui.render();});
    document.getElementById('attackBtn').addEventListener('click',()=>{game.playerAttack();});
    document.getElementById('endTurnBtn').addEventListener('click',()=>game.endTurn());
    document.getElementById('resetBtn').addEventListener('click',()=>{game.reset()});
    // difficulty control
    this.diffRange = document.getElementById('diffRange'); this.diffLabel = document.getElementById('diffLabel');
    this.diffRange.addEventListener('input',()=>{const v=this.diffRange.value;this.diffLabel.textContent=v==1? 'Easy': v==2? 'Medium':'Hard'});
    // set initial label
    this.diffLabel.textContent = this.diffRange.value==1? 'Easy': this.diffRange.value==2? 'Medium':'Hard';
    this.playerHand=document.getElementById('playerHand');this.playerBattle=document.getElementById('playerBattle');
    this.botBattle=document.getElementById('botBattle');this.logEl=document.getElementById('log');
    // attach drop handlers once to player's battlefield (avoid adding repeatedly during render)
    if(this.playerBattle){
      this.playerBattle.addEventListener('dragover',(ev)=>{ev.preventDefault();});
      this.playerBattle.addEventListener('drop',(ev)=>{ev.preventDefault(); const index = Number(ev.dataTransfer.getData('text/plain')); game.handleDropToBattle(index, ev.clientX, ev.clientY);});
    }
  },
  render(){
    // render player's hand as a fan so it looks like held cards
    this.playerHand.innerHTML='';
    const handCount = game.player.hand.length;
    const angleSpread = Math.min(80, 10 * handCount);
    const spacing = Math.min(46, 120 / Math.max(1, handCount));
    const startAngle = handCount>1 ? -angleSpread/2 : 0;
    game.player.hand.forEach((c,i)=>{
      const d=document.createElement('div');d.className='card';d.draggable=true; d.dataset.handIndex=i;
      const title=document.createElement('div');title.className='title';title.textContent=c.id;
      const meta=document.createElement('div');meta.className='meta';
      if(c.type==='land') meta.textContent='Land';
      else if(c.type==='creature') meta.textContent=`Creature — Cost:${c.cost} P/T:${c.power}/${c.toughness}`;
      else meta.textContent=`Spell — Cost:${c.cost}`;
      d.appendChild(title);d.appendChild(meta);
      d.addEventListener('click',()=>game.playerPlayCard(c));
      // drag handlers
      d.addEventListener('dragstart',(e)=>{ e.dataTransfer.setData('text/plain', i); d.classList.add('dragging'); game.startDragPreview(d,e); });
      d.addEventListener('dragend',(e)=>{ d.classList.remove('dragging'); game.endDragPreview(); });
      // compute fan position
      const angle = handCount>1 ? (startAngle + (i * (angleSpread / Math.max(1, handCount-1)))) : 0;
      const offset = (i - (handCount-1)/2) * spacing;
      d.style.left = `calc(50% + ${offset}px)`;
      d.style.transform = `translateX(-50%) rotate(${angle}deg)`;
      d.style.zIndex = 100 + i;
      d.style.setProperty('--hover-rot', `${-angle*0.6}deg`);
      this.playerHand.appendChild(d);
    });
    // render player's battlefield with interactivity
    this.playerBattle.innerHTML='';game.player.battlefield.forEach((c,idx)=>{
      const d=document.createElement('div');d.className='card';
      const frame=document.createElement('div');frame.className='frame';
      const art=document.createElement('div');art.className='art '+(c.color||'');
      // try specific image then generic then SVG
      (function(){
        const imgName = sanitizeFilename(c.id);
        const trySrc = `cards/${c.color}/${imgName}.jpg`;
        const genericSrc = `cards/${c.color}/${c.type}.jpg`;
        const imgEl = document.createElement('img');
        imgEl.src = trySrc;
        imgEl.onload = ()=>{ art.innerHTML=''; art.appendChild(imgEl); };
        imgEl.onerror = ()=>{
          const img2 = document.createElement('img'); img2.src = genericSrc;
          img2.onload = ()=>{ art.innerHTML=''; art.appendChild(img2); };
          img2.onerror = ()=>{ art.innerHTML = renderArtSVG(c.color,c.type,c.id); };
        };
      })();
      const body=document.createElement('div');body.className='body';
      const title=document.createElement('div');title.className='title';title.textContent=c.id;
      const typeLine=document.createElement('div');typeLine.className='type-line';typeLine.textContent=(c.type==='creature'?`Creature — ${c.color}`:c.type==='land'?'Land':`Spell — ${c.color}`);
      const meta=document.createElement('div');meta.className='meta';meta.textContent=(c.type==='creature'?`P/T:${c.power}/${c.toughness}`:c.type);
      const cost=document.createElement('div');cost.className='cost';cost.textContent=c.cost?c.cost:'';
      frame.appendChild(art);body.appendChild(title);body.appendChild(typeLine);body.appendChild(meta);frame.appendChild(body);d.appendChild(frame);d.appendChild(cost);
      if(c.type==='creature'){const pt=document.createElement('div');pt.className='pt-box';pt.textContent=`${c.power}/${c.toughness}`;d.appendChild(pt)}
      d.addEventListener('click',()=>{
        // toggle tapped state on click
        c.tapped = !c.tapped; ui.render();
      });
      this.playerBattle.appendChild(d);
    });
      function renderArtSVG(color,type,id){
        // deterministic PRNG from id string
        function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h ^= s.charCodeAt(i);h += (h<<1)+(h<<4)+(h<<7)+(h<<8)+(h<<24);}return h>>>0}
        function rng(seed){ let s = seed >>> 0; return ()=>{ s = Math.imul(1664525, s) + 1013904223 | 0; return ((s >>> 0)/4294967296); }}
        const seed = hashStr(id || (color+"-"+type)); const r = rng(seed);
        const palettes = {
          white:['#f9fbf8','#f0f6ff','#fff7e6'],
          blue:['#e6f5ff','#cfeefd','#b6e0ff'],
          black:['#e9edf3','#dfe7ee','#c7d2e0'],
          red:['#fff1f1','#ffd7d7','#ffc6c6'],
          green:['#f0fff6','#dfffe6','#c6f7d9']
        };
        const pal = palettes[color] || ['#efefef','#ddd'];
        const gId = 'g-'+(seed%100000);
        // build layered shapes
        const layers = [];
        const blob = (i)=>{
          const points = [];
          const cx = 50 + (r()*20-10)*(i+1)/3; const cy = 30 + (r()*12-6)*(i+1)/3; const rx = 28 - i*6; const ry = 16 - i*3;
          for(let a=0;a<8;a++){ const ang = (a/8)*Math.PI*2; const rad = 0.7 + r()*0.6; const x = cx + Math.cos(ang)*rx*rad; const y = cy + Math.sin(ang)*ry*rad; points.push(`${x.toFixed(1)},${y.toFixed(1)}`); }
          return `<polygon points="${points.join(' ')}" fill="rgba(255,255,255,${0.06 + 0.02*i})" transform="rotate(${(r()*20-10).toFixed(2)},50,30)" />`;
        };
        layers.push(blob(0)); layers.push(blob(1));
        // central motif by type
        const motif = (type==='land')? `<path d="M50 8 L74 44 L26 44 Z" fill="rgba(0,0,0,0.06)" />` :
                      (type==='creature')? `<g fill="rgba(0,0,0,0.06)"><ellipse cx="50" cy="30" rx="14" ry="10"/><path d="M38 30 C44 18,56 18,62 30 C56 28,44 28,38 30 Z"/></g>`:
                      `<g fill="rgba(0,0,0,0.05)"><rect x="32" y="14" width="36" height="32" rx="6"/></g>`;
        const title = (id||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
        // accent shapes
        const accents = `<g opacity="0.18">${Array.from({length:3}).map((_,i)=>`<rect x="${5+i*12}" y="${6+i*6}" width="8" height="40" rx="2" fill="${pal[i%pal.length]}" transform="rotate(${(r()*30-15).toFixed(2)},50,30)" />`).join('')}</g>`;
        return `
          <svg width="100%" height="100%" viewBox="0 0 100 60" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="${gId}" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stop-color="${pal[0]}"/>
                <stop offset="1" stop-color="${pal[1]||pal[0]}"/>
              </linearGradient>
            </defs>
            <rect x="0" y="0" width="100" height="60" fill="url(#${gId})" />
            ${layers.join('\n')}
            ${accents}
            ${motif}
            <text x="8" y="54" font-size="6.5" fill="rgba(0,0,0,0.55)" font-family="Inter, Arial, sans-serif">${title}</text>
          </svg>`;
      }
        function sanitizeFilename(name){
          return (name||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
        }
    // bot battlefield (read-only)
    this.botBattle.innerHTML='';game.bot.battlefield.forEach((c)=>{
      const d=document.createElement('div');d.className='card';
      const frame=document.createElement('div');frame.className='frame';
      const art=document.createElement('div');art.className='art '+(c.color||'');
      (function(){
        const imgName = sanitizeFilename(c.id);
        const trySrc = `cards/${c.color}/${imgName}.jpg`;
        const genericSrc = `cards/${c.color}/${c.type}.jpg`;
        const imgEl = document.createElement('img');
        imgEl.src = trySrc;
        imgEl.onload = ()=>{ art.innerHTML=''; art.appendChild(imgEl); };
        imgEl.onerror = ()=>{
          const img2 = document.createElement('img'); img2.src = genericSrc;
          img2.onload = ()=>{ art.innerHTML=''; art.appendChild(img2); };
          img2.onerror = ()=>{ art.innerHTML = renderArtSVG(c.color,c.type,c.id); };
        };
      })();
      const body=document.createElement('div');body.className='body';
      const title=document.createElement('div');title.className='title';title.textContent=c.id;
      const typeLine=document.createElement('div');typeLine.className='type-line';typeLine.textContent=(c.type==='creature'?`Creature — ${c.color}`:c.type==='land'?'Land':`Spell — ${c.color}`);
      const meta=document.createElement('div');meta.className='meta';meta.textContent=(c.type==='creature'?`P/T:${c.power}/${c.toughness}`:c.type);
      frame.appendChild(art);body.appendChild(title);body.appendChild(typeLine);body.appendChild(meta);frame.appendChild(body);d.appendChild(frame);
      if(c.type==='creature'){const pt=document.createElement('div');pt.className='pt-box';pt.textContent=`${c.power}/${c.toughness}`;d.appendChild(pt)};
      if(c.tapped) d.style.opacity=0.6;this.botBattle.appendChild(d);
    });
    document.getElementById('playerLife').textContent=game.player.life;document.getElementById('botLife').textContent=game.bot.life;
    document.getElementById('playerLibraryCount').textContent=game.player.library.length;
    document.getElementById('botHandCount').textContent=game.bot.hand.length;
    document.getElementById('playerMana').textContent=game.player.mana+'/'+game.player.maxMana;
  },
  log(s){this.logEl.appendChild(document.createElement('div')).textContent=s}
}

const game = {
  init(){ui.init();},
  start(deckKey){
    document.getElementById('setup').classList.add('hidden');document.getElementById('game').classList.remove('hidden');
    // remove previous deck classes
    const playerEl=document.getElementById('player'); const botEl=document.getElementById('opponent');
    ['white','blue','black','red','green'].forEach(c=>{playerEl.classList.remove('deck-'+c);botEl.classList.remove('deck-'+c)});

    this.player=new PlayerState('You',DECKS[deckKey]);
    const botKey=Object.keys(DECKS).find(k=>k!==deckKey);
    this.bot=new PlayerState('Bot',DECKS[botKey]);
    // add deck classes for styling
    playerEl.classList.add('deck-'+deckKey); botEl.classList.add('deck-'+botKey);
    this.turn=1;this.active='player';
    this.player.maxMana=0;this.player.mana=0;this.player.landsPlayed=0;
    this.bot.maxMana=0;this.bot.mana=0;this.bot.landsPlayed=0;
    this.player.draw(7);this.bot.draw(7);ui.render();ui.log('Game started');
  },

  getBotDifficulty(){return (this.ui && this.ui.diffRange)? Number(this.ui.diffRange.value) : (document.getElementById('diffRange')?Number(document.getElementById('diffRange').value):2)},
  reset(){
    // clear UI and show setup
    document.getElementById('game').classList.add('hidden');
    document.getElementById('setup').classList.remove('hidden');
    this.player=null;this.bot=null;this.turn=0;this.active=null;
    ui.log('Game reset. Choose a deck and start.');
  },
  // drag preview helpers
  startDragPreview(elem,event){
    // create floating clone
    const rect = elem.getBoundingClientRect();
    this._floating = elem.cloneNode(true); this._floating.classList.add('floating');
    document.body.appendChild(this._floating); this._floating.style.left = rect.left+'px'; this._floating.style.top = rect.top+'px';
    this._floating.style.width = rect.width+'px'; this._floating.style.height = rect.height+'px';
    this._dragOffsetX = event.clientX - rect.left; this._dragOffsetY = event.clientY - rect.top;
    const move = (e)=>{ if(this._floating){ this._floating.style.transform = `translate(${e.clientX - this._dragOffsetX - rect.left}px, ${e.clientY - this._dragOffsetY - rect.top}px)`; }};
    this._dragMove = move; window.addEventListener('dragover', move);
  },
  endDragPreview(){ if(this._floating){ window.removeEventListener('dragover', this._dragMove); this._floating.remove(); this._floating=null; }},

  handleDropToBattle(handIndex, clientX, clientY){
    // attempt to play the card from hand index onto battlefield (respect rules)
    const card = this.player.hand[handIndex]; if(!card) return;
    if(card.type==='land'){
      if(this.player.playLand(card)) ui.log('You played land (drop)'); else ui.log('Already played a land this turn');
    } else if(card.type==='creature'){
      const need=card.cost - this.player.mana; if(need>0){ if(!this.player.tapForMana(need)) return ui.log('Not enough untapped lands'); }
      if(this.player.playCreature(card)) ui.log('You cast '+card.id+' (drop)'); else ui.log('Unable to cast');
    } else ui.log('Spell casting not implemented');
    ui.render();
  },
  endTurn(){
    ui.log(this.active+" ends turn");
    if(this.active==='player'){
      // cleanup: untap opponent? here we just reset player's landsPlayed
      this.player.landsPlayed=0;this.active='bot';this.botTurn();
    } else {
      this.active='player';this.turn++;
      // untap player's permanents
      this.player.battlefield.forEach(c=>{if(c.tapped) c.tapped=false});
      this.player.maxMana=Math.min(10,this.player.maxMana+1);this.player.mana=this.player.maxMana;this.player.landsPlayed=0;this.player.draw(1);
      ui.log('Your turn begins');
    }
    ui.render();
  },
  botPlay(){
    // legacy (unused)
  },
  botTurn(){
    // draw step
    this.bot.draw(1);
    // untap
    this.bot.battlefield.forEach(c=>{if(c.tapped) c.tapped=false});
    // increment mana
    this.bot.maxMana=Math.min(10,this.bot.maxMana+1);this.bot.mana=this.bot.maxMana;this.bot.landsPlayed=0;
    // play a land if available (always tries)
    const landIdx=this.bot.hand.findIndex(c=>c.type==='land');
    if(landIdx>=0){const land=this.bot.hand.splice(landIdx,1)[0];this.bot.battlefield.push({...land,tapped:false});ui.log('Bot plays land')}
    // bot difficulty affects play style
    const diff = Number(document.getElementById('diffRange')?.value || 2);
    if(diff===1){
      // Easy: random plays
      const creatures = this.bot.hand.filter(c=>c.type==='creature');
      shuffle(creatures);
      for(const c of creatures){ if(c.cost<=this.bot.availableMana()){ this.bot.tapForMana(c.cost); this.bot.playCreature(c); ui.log('Bot plays '+c.id); }}
    } else if(diff===2){
      // Medium: play cheapest then medium
      const creatures = this.bot.hand.filter(c=>c.type==='creature').sort((a,b)=>a.cost-b.cost);
      for(const c of creatures){ if(c.cost<=this.bot.availableMana()){ this.bot.tapForMana(c.cost); this.bot.playCreature(c); ui.log('Bot plays '+c.id); }}
    } else {
      // Hard: prioritize highest power per cost ratio
      const creatures = this.bot.hand.filter(c=>c.type==='creature').sort((a,b)=>(b.power/b.cost)-(a.power/a.cost));
      for(const c of creatures){ if(c.cost<=this.bot.availableMana()){ this.bot.tapForMana(c.cost); this.bot.playCreature(c); ui.log('Bot plays '+c.id); }}
    }
    setTimeout(()=>this.endTurn(),500);
  }
  ,
  playerDrawStep(){
    if(this.active!=='player') return; this.player.draw(1); ui.log('You draw a card');
    // animate last drawn card
    setTimeout(()=>{
      const hand = this.playerHand.querySelectorAll('.card'); if(hand.length){ const c=hand[hand.length-1]; c.classList.add('deal-anim'); setTimeout(()=>c.classList.remove('deal-anim'),400); }
    },50);
  },
  playerPlayCard(card){
    if(this.active!=='player') return ui.log('Not your turn');
    if(card.type==='land'){
      if(this.player.playLand(card)) ui.log('You played land'); else ui.log('You already played a land this turn');
    } else if(card.type==='creature'){
      // attempt to tap lands for mana
      const need=card.cost - this.player.mana;
      if(need>0){ if(!this.player.tapForMana(need)) return ui.log('Not enough untapped lands'); }
      if(this.player.playCreature(card)) ui.log('You cast '+card.id); else ui.log('Unable to cast');
    } else {
      ui.log('Spell casting not implemented');
    }
    ui.render();
  }
  ,
  playerAttack(){
    if(this.active!=='player') return ui.log('Not your turn');
    // all untapped creatures attack
    const attackers = this.player.battlefield.filter(c=>c.type==='creature' && !c.tapped);
    if(attackers.length===0) return ui.log('No creatures to attack with');
    attackers.forEach(c=>c.tapped=true);
    // simple automatic blocking: bot blocks with highest-toughness creatures one-to-one
    const blockers = this.bot.battlefield.filter(c=>c.type==='creature' && !c.tapped).slice().sort((a,b)=>b.toughness-a.toughness);
    const assignments = [];
    let unblockedDamage=0;
    for(let i=0;i<attackers.length;i++){
      const atk=attackers[i];
      const blk=blockers.shift();
      if(blk){
        // exchange damage
        blk.toughness -= atk.power;
        atk.toughness -= blk.power;
        assignments.push({atk,blk});
      } else {
        unblockedDamage += atk.power;
      }
    }
    if(unblockedDamage>0){this.bot.life-=unblockedDamage;ui.log(`You deal ${unblockedDamage} unblocked damage`)}
    // remove dead creatures
    const removeDead = (owner)=>{
      const before=owner.battlefield.length;
      owner.battlefield = owner.battlefield.filter(c=>!(c.type==='creature' && c.toughness<=0));
      const after=owner.battlefield.length; if(before!==after) ui.log(`${owner.name} lost ${before-after} creature(s)`);
    };
    removeDead(this.player); removeDead(this.bot);
    ui.render(); this.checkWin();
  },

  botAttack(){
    // bot attacks with all untapped creatures
    const attackers = this.bot.battlefield.filter(c=>c.type==='creature' && !c.tapped);
    if(attackers.length===0) return ui.log('Bot has no attackers');
    attackers.forEach(c=>c.tapped=true);
    // player auto-blocks with highest toughness creatures
    const blockers = this.player.battlefield.filter(c=>c.type==='creature' && !c.tapped).slice().sort((a,b)=>b.toughness-a.toughness);
    let unblockedDamage=0;
    for(let i=0;i<attackers.length;i++){
      const atk=attackers[i];
      const blk=blockers.shift();
      if(blk){
        blk.toughness -= atk.power; atk.toughness -= blk.power;
      } else unblockedDamage += atk.power;
    }
    if(unblockedDamage>0){this.player.life-=unblockedDamage;ui.log(`Bot deals ${unblockedDamage} unblocked damage`)}
    // remove dead
    const removeDead = (owner)=>{
      owner.battlefield = owner.battlefield.filter(c=>!(c.type==='creature' && c.toughness<=0));
    };
    removeDead(this.player); removeDead(this.bot);
    ui.render(); this.checkWin();
  },

  checkWin(){
    if(this.bot.life<=0){ui.log('You win!'); this.active=null; return}
    if(this.player.life<=0){ui.log('You lost.'); this.active=null; return}
  }
};

window.addEventListener('load',()=>{game.init();});
