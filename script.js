const mainDisplay = document.getElementById('main-display');
const subClock = document.getElementById('sub-clock');
const subClockTime = subClock.querySelector('span');
const modeText = document.getElementById('mode-text');
const timerInput = document.getElementById('timer-input');
const btnStart = document.getElementById('btn-start');
const btnReset = document.getElementById('btn-reset');

const statusLabels = document.querySelectorAll('.status-label');
const statusLights = document.querySelectorAll('.light');
const STATES = ['time', 'ready', 'urgent', 'complete'];

// State
let MODE = 'CLOCK';
let timerEndTime = 0;
let timerRunning = false;
let isEmergency = false;

// Audio Context
let audioCtx = null;

// Init
setStatus('time');
requestAnimationFrame(updateLoop);

// --- Controls ---
btnStart.addEventListener('click', () => {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    const mins = parseInt(timerInput.value);
    if (mins > 0) {
        startTimer(mins);
    }
});

btnReset.addEventListener('click', () => {
    stopTimer();
});

// --- Audio & Visual ---
let lastBeepTime = 0;
function playBeep(currentTime) {
    if (!audioCtx) return;
    if (currentTime - lastBeepTime < 1000) return;

    lastBeepTime = currentTime;

    // Audio
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(880, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.1);

    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);

    // Visual Flash
    triggerFlash();
}

function triggerFlash() {
    document.body.classList.add('beat-flash');
    setTimeout(() => {
        document.body.classList.remove('beat-flash');
    }, 150);
}

// --- Logic ---
function startTimer(minutes) {
    MODE = 'TIMER';
    timerEndTime = Date.now() + (minutes * 60 * 1000);
    timerRunning = true;

    // UI Update
    modeText.innerText = "TIMER ACTIVE";
    modeText.style.color = "";
    subClock.style.opacity = 1;
    btnStart.disabled = true;
    timerInput.disabled = true;

    setStatus('ready');
}

function stopTimer() {
    MODE = 'CLOCK';
    timerRunning = false;
    setEmergency(false);
    document.body.classList.remove('beat-flash');

    // UI Restore
    modeText.innerText = "CURRENT TIME";
    subClock.style.opacity = 0;
    mainDisplay.style.color = "";
    btnStart.disabled = false;
    timerInput.disabled = false;

    setStatus('time');
}

function setEmergency(enable) {
    if (isEmergency === enable) return;
    isEmergency = enable;
    if (enable) {
        document.body.classList.add('emergency');
    } else {
        document.body.classList.remove('emergency');
    }
}

function updateLoop() {
    const now = new Date();

    if (MODE === 'CLOCK') {
        renderTime(now, mainDisplay);
    } else {
        // TIMER MODE
        const remaining = timerEndTime - now.getTime();

        // Render Sub Clock
        const h = String(now.getHours()).padStart(2, '0');
        const m = String(now.getMinutes()).padStart(2, '0');
        const s = String(now.getSeconds()).padStart(2, '0');
        subClockTime.innerText = `${h}:${m}:${s}`;

        if (remaining <= 0) {
            renderZero(mainDisplay);
            setStatus('complete');

            if (remaining < -3000) {
                stopTimer();
            } else {
                setEmergency(true);
                if (isEmergency) playBeep(Date.now());
            }
        } else {
            renderDuration(remaining, mainDisplay);

            if (remaining < 10000) {
                setEmergency(true);
                playBeep(Date.now());
                setStatus('urgent');
            } else {
                setEmergency(false);
                setStatus('ready');
            }
        }
    }

    requestAnimationFrame(updateLoop);
}

// Helper: Blink visibility
function getColon() {
    const now = Date.now();
    const isVisible = (now % 1000) < 500;
    return `<span class="blink-colon" style="visibility: ${isVisible ? 'visible' : 'hidden'}">:</span>`;
}

// Always visible colon for groups or MS
function getFixedColon() {
    return `<span class="fixed-colon">:</span>`;
}

function renderTime(dateObj, element) {
    const h = String(dateObj.getHours()).padStart(2, '0');
    const m = String(dateObj.getMinutes()).padStart(2, '0');
    const s = String(dateObj.getSeconds()).padStart(2, '0');
    const ms = String(Math.floor(dateObj.getMilliseconds() / 10)).padStart(2, '0');

    // Group 1: HH:MM
    // Group 2: :SS:MS
    // Note: The colon between MM and SS needs to be handled carefully.
    // Logic: [HH:MM] [ :SS:MS ]
    // The colon before SS belongs to the second line visually in the requests "00:00 and :00:00"

    const upper = `<span class="timer-upper">${h}${getColon()}${m}</span>`;
    const lower = `<span class="timer-lower">${getColon()}${s}<span class="ms">${getFixedColon()}${ms}</span></span>`;

    element.innerHTML = `${upper}${lower}`;
}

function renderDuration(msDuration, element) {
    const totalSec = Math.floor(msDuration / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const ms = Math.floor((msDuration % 1000) / 10);

    const hStr = String(h).padStart(2, '0');
    const mStr = String(m).padStart(2, '0');
    const sStr = String(s).padStart(2, '0');
    const msStr = String(ms).padStart(2, '0');

    const upper = `<span class="timer-upper">${hStr}${getColon()}${mStr}</span>`;
    const lower = `<span class="timer-lower">${getColon()}${sStr}<span class="ms">${getFixedColon()}${msStr}</span></span>`;

    element.innerHTML = `${upper}${lower}`;
}

function renderZero(element) {
    const upper = `<span class="timer-upper">00:00</span>`;
    const lower = `<span class="timer-lower">:00<span class="ms">:00</span></span>`;
    element.innerHTML = `${upper}${lower}`;
}

function setStatus(activeState) {
    statusLabels.forEach((el, idx) => {
        const stateName = STATES[idx];
        el.className = 'status-label';
        if (stateName === activeState) {
            el.classList.add('active');
        }
    });

    statusLights.forEach((el, idx) => {
        const stateName = STATES[idx];
        el.className = 'light ' + stateName;
        if (stateName === activeState) el.classList.add('active');
    });
}
console.log("ANGEL CLOCK v2.4 (Split Lines HTML)");
