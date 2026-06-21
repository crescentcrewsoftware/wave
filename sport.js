const scoreA = document.querySelector('.team-a .team-score');
const scoreB = document.querySelector('.team-b .team-score');
const timeLeft = document.querySelector('.time-left');
const ball = document.querySelector('.ball');
const eventFeed = document.querySelector('.event-feed');

let scoreAValue = 24;
let scoreBValue = 21;
let minutes = 7;
let seconds = 34;
let currentEvent = 0;

const events = [
  { time: '07:42', text: 'All Blacks score a brilliant try in the corner after a sweeping backline move.', scoreA: 24, scoreB: 21 },
  { time: '07:10', text: 'Springboks win a crucial scrum penalty, gaining field position in the 22.', scoreA: 24, scoreB: 21 },
  { time: '06:45', text: 'All Blacks execute a perfect lineout drive, powering toward the line.', scoreA: 24, scoreB: 21 },
  { time: '06:12', text: 'Springboks secure a turnover and launch a counter-attack from their own territory.', scoreA: 24, scoreB: 21 },
  { time: '05:20', text: 'High tackle penalty on the All Blacks; Springboks set up for a lineout close to the goal line.', scoreA: 24, scoreB: 21 },
  { time: '04:05', text: 'All Blacks defend the ruck with intensity, holding the Springboks out under the posts.', scoreA: 24, scoreB: 21 }
];

function updateScoreboard() {
  scoreA.textContent = scoreAValue;
  scoreB.textContent = scoreBValue;
  timeLeft.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function renderEvents() {
  if (!eventFeed) return;
  eventFeed.innerHTML = `
    <h3>Play-by-play timeline</h3>
    ${events.map((event, index) => `
      <div class="event-item ${index === currentEvent ? 'active' : ''}">
        <span>${event.time}</span>
        <p>${event.text}</p>
      </div>
    `).join('')}
  `;
}

function nextEvent() {
  if (currentEvent < events.length - 1) {
    currentEvent += 1;
    const event = events[currentEvent];
    scoreAValue = event.scoreA;
    scoreBValue = event.scoreB;
    updateScoreboard();
    renderEvents();
  }
}

function tickClock() {
  if (minutes === 0 && seconds === 0) return;
  if (seconds === 0) {
    minutes -= 1;
    seconds = 59;
  } else {
    seconds -= 1;
  }
  if (seconds % 14 === 0) {
    nextEvent();
  }
  updateScoreboard();
}

function animateBall() {
  const x = 45 + Math.sin(Date.now() * 0.0034) * 20;
  const y = 55 + Math.cos(Date.now() * 0.0032) * 18;
  ball.style.left = `${x}%`;
  ball.style.top = `${y}%`;
  requestAnimationFrame(animateBall);
}

function init() {
  renderEvents();
  updateScoreboard();
  requestAnimationFrame(animateBall);
  setInterval(tickClock, 1000);
}

init();
