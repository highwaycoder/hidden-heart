// — Engine —

let currentPassage = null;
let audioStarted = false;

function render(name) {
  const next = document.querySelector(`[data-passage="${name}"]`);
  if (!next) return;

  if (currentPassage) {
    currentPassage.hidden = true;
    currentPassage.classList.remove('visible');
  }

  next.hidden = false;
  next.style.animation = 'none';
  const choicesEl = next.querySelector('.choices');
  if (choicesEl) choicesEl.style.animation = 'none';

  requestAnimationFrame(() => {
    next.style.animation = '';
    if (choicesEl) choicesEl.style.animation = '';
  });

  currentPassage = next;

  // Set audio mood for this passage
  const mood = next.dataset.mood;
  if (mood) setMood(mood);

  // Wire up choice buttons
  next.querySelectorAll('.choice').forEach(btn => {
    // Clone to remove any old listeners
    const fresh = btn.cloneNode(true);
    btn.replaceWith(fresh);
    fresh.addEventListener('click', () => {
      // Init audio on first user interaction (browser autoplay policy)
      if (!audioStarted) {
        initAudio();
        audioStarted = true;
      }
      render(fresh.dataset.to);
    });
  });

  // Trigger ending sequence
  if (next.hasAttribute('data-ending')) {
    setTimeout(fadeOutAndEnd, 2200);
  }
}

function fadeOutAndEnd() {
  const passage = currentPassage;
  const textEl = passage.querySelector('.passage-text');
  const heroEl = passage.querySelector('.hero-words');
  const words = [];

  // Wrap every word in a fade-span, but leave .hero-words alone
  textEl.querySelectorAll('p').forEach(p => {
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    textNodes.forEach(node => {
      // Skip text inside .hero-words — it stays as-is
      if (node.parentElement.closest('.hero-words')) return;

      const parts = node.textContent.split(/(\s+)/);
      const frag = document.createDocumentFragment();
      parts.forEach(part => {
        if (part.trim()) {
          const span = document.createElement('span');
          span.className = 'fade-word';
          span.textContent = part;
          frag.appendChild(span);
          words.push(span);
        } else {
          frag.appendChild(document.createTextNode(part));
        }
      });
      node.replaceWith(frag);
    });
  });

  // Fade out all non-hero words one by one
  let i = 0;
  const interval = setInterval(() => {
    if (i < words.length) {
      words[i].classList.add('gone');
      i++;
    } else {
      clearInterval(interval);
      setTimeout(() => animateHero(textEl, heroEl), 1200);
    }
  }, 380);
}

function animateHero(textEl, heroEl) {
  // FIRST: record where .hero-words sits right now
  const startRect = heroEl.getBoundingClientRect();
  const startFontSize = parseFloat(getComputedStyle(heroEl).fontSize);
  const startColor = getComputedStyle(heroEl).color;

  // Pull it out of flow and pin it at its current position
  heroEl.style.position = 'fixed';
  heroEl.style.left = startRect.left + 'px';
  heroEl.style.top = startRect.top + 'px';
  heroEl.style.margin = '0';
  heroEl.style.fontSize = startFontSize + 'px';
  heroEl.style.color = startColor;

  // Hide everything else in the passage
  textEl.style.visibility = 'hidden';
  // But keep the hero visible
  heroEl.style.visibility = 'visible';

  // Force layout so the browser registers the starting position
  heroEl.getBoundingClientRect();

  // LAST: animate to viewport center, bigger, brighter
  requestAnimationFrame(() => {
    heroEl.style.transition = 'all 2.5s cubic-bezier(0.25, 0.1, 0.25, 1)';
    heroEl.style.left = '50%';
    heroEl.style.top = '50%';
    heroEl.style.transform = 'translate(-50%, -50%)';
    heroEl.style.fontSize = '2.4em';
    heroEl.style.color = '#f0dcc8';
  });

  // After move completes: hold, then fade to black
  setTimeout(() => {
    setTimeout(() => {
      heroEl.style.transition = 'opacity 1.2s ease';
      heroEl.style.opacity = '0';

      document.body.style.transition = 'background-color 1.5s ease';
      document.body.style.backgroundColor = '#000000';

      fadeOutAudio(1.5);

      // Show restart after everything settles
      setTimeout(() => {
        const btn = document.getElementById('restart');
        btn.hidden = false;
        requestAnimationFrame(() => btn.classList.add('visible'));
      }, 2500);
    }, 2500);
  }, 2500);
}


// — Start —
document.getElementById('restart').addEventListener('click', () => {
  window.location.reload();
});

// Audio preview on splash screen
let previewPlaying = false;

document.getElementById('audio-preview').addEventListener('click', () => {
  initAudio();
  audioStarted = true;

  if (!previewPlaying) {
    setMood('living');
    previewPlaying = true;
    document.getElementById('audio-preview').textContent = 'stop preview';
    document.getElementById('audio-preview').classList.add('playing');
  } else {
    // Fade out preview
    activeVoices.forEach(voice => {
      const now = ctx.currentTime;
      voice.voiceGain.gain.cancelScheduledValues(now);
      voice.voiceGain.gain.setValueAtTime(voice.voiceGain.gain.value, now);
      voice.voiceGain.gain.linearRampToValueAtTime(0, now + 1);
      const ref = voice;
      setTimeout(() => {
        ref.oscillators.forEach(o => o.stop());
        ref.lfoNodes.forEach(o => o.stop());
      }, 1200);
    });
    activeVoices = [];
    stopMelody();
    stopTidalCycle();
    previewPlaying = false;
    document.getElementById('audio-preview').textContent = 'preview audio';
    document.getElementById('audio-preview').classList.remove('playing');
  }
});

// Volume slider — adjusts master gain and unlocks "begin"
const slider = document.getElementById('volume-slider');
const startBtn = document.getElementById('splash-start');
const gateHint = document.getElementById('splash-gate-hint');

slider.addEventListener('input', () => {
  const vol = slider.value / 100;
  if (ctx && masterGain) {
    masterGain.gain.value = vol * 0.24; // scale: slider 50% = 0.12 (our default)
  }

  // Unlock begin once the user has touched the slider
  if (startBtn.disabled) {
    startBtn.disabled = false;
    startBtn.classList.remove('splash-start-locked');
    gateHint.classList.add('hidden');
  }
});

document.getElementById('splash-start').addEventListener('click', () => {
  if (startBtn.disabled) return;

  initAudio();
  audioStarted = true;

  // Stop preview if it's playing
  if (previewPlaying) {
    activeVoices.forEach(voice => {
      voice.oscillators.forEach(o => o.stop());
      voice.lfoNodes.forEach(o => o.stop());
    });
    activeVoices = [];
    stopMelody();
    stopTidalCycle();
    previewPlaying = false;
  }

  // Apply the slider volume for the game
  const vol = slider.value / 100;
  masterGain.gain.value = vol * 0.24;

  const splash = document.getElementById('splash');
  splash.classList.add('leaving');
  splash.addEventListener('animationend', () => {
    splash.hidden = true;
    render('Start');
  });
});
