/**
 * POMOFOCUS - CORE JAVASCRIPT
 * Implements Pomodoro timer state, Page Visibility API monitoring,
 * LocalStorage persistence, notifications, closures, and custom settings.
 */

document.addEventListener('DOMContentLoaded', () => {
  
  // ==========================================
  // 0. WORKSPACE AUTHENTICATION (RUSH / 2005)
  // ==========================================
  const loginContainer = document.getElementById('login-container');
  const loginForm = document.getElementById('login-form');
  const loginUsernameInput = document.getElementById('login-username');
  const loginPasswordInput = document.getElementById('login-password');
  const loginErrorMsg = document.getElementById('login-error');
  const appContainer = document.querySelector('.app-container');
  const loginCard = document.querySelector('.login-glass-card');

  // Check if session is already authenticated
  if (sessionStorage.getItem('pomofocus_logged') === 'true') {
    loginContainer.classList.add('fade-out');
    appContainer.classList.remove('hidden-app');
  }

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const username = loginUsernameInput.value.trim();
    const password = loginPasswordInput.value;

    if (username === 'rush' && password === '2005') {
      // Authenticated!
      sessionStorage.setItem('pomofocus_logged', 'true');
      loginErrorMsg.classList.add('hidden');
      loginContainer.classList.add('fade-out');
      appContainer.classList.remove('hidden-app');
      
      // Log event in focus tracker
      tracker.addLog('system', 'Login Success', 'User authenticated to PomoFocus workspace.');
      renderDashboard();
    } else {
      // Access Denied
      loginErrorMsg.classList.remove('hidden');
      
      // Reset card shake animation
      loginCard.classList.remove('shake-card');
      void loginCard.offsetWidth; // Force element reflow
      loginCard.classList.add('shake-card');
      
      // Clear password field
      loginPasswordInput.value = '';
      
      tracker.addLog('system', 'Login Failed', `Failed login attempt with username: ${username}`);
      renderDashboard();
    }
  });

  // ==========================================
  // 1. MOTIVATIONAL QUOTES DATA
  // ==========================================
  const MOTIVATIONAL_QUOTES = [
    { text: "Your focus determines your reality.", author: "Qui-Gon Jinn" },
    { text: "Focus on being productive instead of busy.", author: "Tim Ferriss" },
    { text: "Concentrate all your thoughts upon the work at hand.", author: "Alexander Graham Bell" },
    { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
    { text: "The successful warrior is the average person, with laser-like focus.", author: "Bruce Lee" },
    { text: "Focus is a matter of deciding what things you're not going to do.", author: "John Carmack" },
    { text: "Work hard in silence, let your success be your noise.", author: "Frank Ocean" },
    { text: "Amateurs sit and wait for inspiration, the rest of us just get up and go to work.", author: "Stephen King" },
    { text: "The key to productivity is to rotate your mind to new tasks before it saturates.", author: "Nikola Tesla" },
    { text: "It is not that I am so smart, it's just that I stay with problems longer.", author: "Albert Einstein" }
  ];

  // ==========================================
  // 2. CLOSURE-BASED STATE TRACKER
  // ==========================================
  const createFocusTracker = () => {
    // Encapsulated private state variables (Closures)
    let completedSessions = 0;
    let focusStreak = 0;
    let totalFocusTime = 0; // in seconds
    let totalAwayTime = 0;  // in seconds
    let activityLogs = [];

    // Helper: Get formatted current time HH:MM:SS
    const getFormattedTimestamp = () => {
      const now = new Date();
      return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    };

    // Load initial values from LocalStorage if they exist
    const loadFromLocalStorage = () => {
      try {
        const savedData = localStorage.getItem('pomofocus_stats');
        if (savedData) {
          const parsed = JSON.parse(savedData);
          completedSessions = parsed.completedSessions || 0;
          focusStreak = parsed.focusStreak || 0;
          totalFocusTime = parsed.totalFocusTime || 0;
          totalAwayTime = parsed.totalAwayTime || 0;
          activityLogs = parsed.activityLogs || [];
        }
      } catch (e) {
        console.error("Failed to load from localStorage:", e);
      }
    };

    // Save current state to LocalStorage
    const saveToLocalStorage = () => {
      try {
        const stateToSave = {
          completedSessions,
          focusStreak,
          totalFocusTime,
          totalAwayTime,
          activityLogs
        };
        localStorage.setItem('pomofocus_stats', JSON.stringify(stateToSave));
      } catch (e) {
        console.error("Failed to save to localStorage:", e);
      }
    };

    // Initialize state
    loadFromLocalStorage();

    // Return public methods accessing the closure variables
    return {
      getStats() {
        return {
          completedSessions,
          focusStreak,
          totalFocusTime,
          totalAwayTime,
          activityLogs: [...activityLogs]
        };
      },

      incrementSessions() {
        completedSessions++;
        focusStreak++;
        this.addLog('session', 'Focus Completed', `Completed Focus Session #${completedSessions}! Streak is now ${focusStreak}.`);
        saveToLocalStorage();
        return completedSessions;
      },

      resetStreak() {
        const oldStreak = focusStreak;
        focusStreak = 0;
        if (oldStreak > 0) {
          this.addLog('system', 'Streak Reset', `Focus streak reset to 0 after break/reset.`);
        }
        saveToLocalStorage();
      },

      incrementFocusTime(seconds) {
        totalFocusTime += seconds;
        saveToLocalStorage();
      },

      incrementAwayTime(seconds) {
        totalAwayTime += seconds;
        saveToLocalStorage();
      },

      addLog(type, event, details, durationSeconds = null) {
        const logEntry = {
          id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timestamp: getFormattedTimestamp(),
          type, // 'session' | 'distraction' | 'system'
          event,
          details,
          duration: durationSeconds
        };
        activityLogs.unshift(logEntry);
        
        // Cap logs size at 50 to avoid LocalStorage bloat
        if (activityLogs.length > 50) {
          activityLogs.pop();
        }
        saveToLocalStorage();
        return logEntry;
      },

      clearAll() {
        completedSessions = 0;
        focusStreak = 0;
        totalFocusTime = 0;
        totalAwayTime = 0;
        activityLogs = [];
        this.addLog('system', 'Logs Reset', 'Dashboard tracking has been reset completely.');
        saveToLocalStorage();
      }
    };
  };

  // Instantiate our closure focus tracker
  const tracker = createFocusTracker();

  // ==========================================
  // 3. UI ELEMENT SELECTORS
  // ==========================================
  const timerTimeDisplay = document.getElementById('timer-time');
  const timerStatusDisplay = document.getElementById('timer-status');
  const timerCard = document.querySelector('.timer-card');
  const progressRing = document.getElementById('timer-progress-ring');
  const modePills = document.querySelectorAll('.mode-pill');
  
  const btnStart = document.getElementById('btn-start');
  const btnPause = document.getElementById('btn-pause');
  const btnReset = document.getElementById('btn-reset');
  
  const focusScoreValue = document.getElementById('focus-score-value');
  const focusScoreBar = document.getElementById('focus-score-bar');
  const completedSessionsCount = document.getElementById('completed-sessions-count');
  const streakCount = document.getElementById('streak-count');
  const nextBreakCountdown = document.getElementById('next-break-countdown');
  
  const totalActiveSessionTime = document.getElementById('total-active-session-time');
  const totalFocusTimeDisplay = document.getElementById('total-focus-time-display');
  const totalAwayTimeDisplay = document.getElementById('total-away-time-display');
  
  const distFocusBar = document.getElementById('dist-focus-bar');
  const distAwayBar = document.getElementById('dist-away-bar');
  const distFocusPct = document.getElementById('dist-focus-pct');
  const distAwayPct = document.getElementById('dist-away-pct');
  
  const logBody = document.getElementById('log-body');
  const btnExport = document.getElementById('btn-export');
  const btnClear = document.getElementById('btn-clear');
  
  const themeToggle = document.getElementById('theme-toggle');
  
  // Settings Modal Elements
  const settingsModal = document.getElementById('settings-modal');
  const settingsBtn = document.getElementById('settings-btn');
  const settingsClose = document.getElementById('settings-close');
  const settingsForm = document.getElementById('settings-form');
  const settingsResetBtn = document.getElementById('settings-reset-defaults');
  
  // Settings Fields
  const inputFocus = document.getElementById('input-focus');
  const inputShortBreak = document.getElementById('input-short-break');
  const inputLongBreak = document.getElementById('input-long-break');
  const inputSound = document.getElementById('input-sound');
  const inputNotifications = document.getElementById('input-notifications');
  
  // Motivational Quotes Elements
  const quoteText = document.getElementById('quote-text');
  const quoteAuthor = document.getElementById('quote-author');

  // ==========================================
  // 4. TIMER & CONFIGURATION STATE
  // ==========================================
  let timerInterval = null;
  let currentMode = 'focus'; // 'focus' | 'shortBreak' | 'longBreak'
  let secondsRemaining = 0;
  let totalDurationSeconds = 0;
  let timerIsRunning = false;
  let lastTickTime = null; // Used for absolute time delta check
  
  // Away State Tracking
  let awayStartTime = null;

  // Settings Object (Synced with LocalStorage)
  let settings = {
    focus: 25,
    shortBreak: 5,
    longBreak: 15,
    sound: true,
    notifications: false
  };

  const RING_CIRCUMFERENCE = 2 * Math.PI * 88; // 2 * PI * r (~552.92)
  progressRing.style.strokeDasharray = RING_CIRCUMFERENCE;

  // Load Settings
  const loadSettings = () => {
    try {
      const savedSettings = localStorage.getItem('pomofocus_settings');
      if (savedSettings) {
        settings = { ...settings, ...JSON.parse(savedSettings) };
      }
      
      // Update form values
      inputFocus.value = settings.focus;
      inputShortBreak.value = settings.shortBreak;
      inputLongBreak.value = settings.longBreak;
      inputSound.checked = settings.sound;
      inputNotifications.checked = settings.notifications;
    } catch (e) {
      console.error("Failed to load settings:", e);
    }
  };

  const saveSettings = () => {
    try {
      localStorage.setItem('pomofocus_settings', JSON.stringify(settings));
    } catch (e) {
      console.error("Failed to save settings:", e);
    }
  };

  // ==========================================
  // 5. HELPER FORMATTING FUNCTIONS
  // ==========================================
  const formatSecondsToMMSS = (totalSecs) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatSecondsToHoursMins = (totalSecs) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    
    if (hrs > 0) {
      return `${hrs}h ${mins}m`;
    }
    if (mins > 0) {
      return `${mins}m ${secs}s`;
    }
    return `${secs}s`;
  };

  // ==========================================
  // 6. SYNTHESIZER AUDIO & DESKTOP NOTIFICATIONS
  // ==========================================
  
  // Custom synth to play chime sound
  const playSynthChime = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      
      const playNode = (freq, time, duration, volume) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);
        
        // Arpeggio sound
        gain.gain.setValueAtTime(volume, time);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.start(time);
        osc.stop(time + duration);
      };
      
      const now = ctx.currentTime;
      // High-quality three-tone notification chime
      playNode(523.25, now, 0.4, 0.15);      // C5
      playNode(659.25, now + 0.12, 0.4, 0.15); // E5
      playNode(783.99, now + 0.24, 0.6, 0.15); // G5
    } catch (err) {
      console.warn("Synth chime failed to execute:", err);
    }
  };

  // Play audio alerts
  const triggerNotificationAlert = (modeName) => {
    if (!settings.sound) return;

    const audioEl = document.getElementById('timer-sound');
    if (audioEl) {
      audioEl.currentTime = 0;
      audioEl.play().catch(e => {
        console.warn("Audio element playback blocked. Falling back to synthesized AudioContext beep.");
        playSynthChime();
      });
    } else {
      playSynthChime();
    }
  };

  // Show desktop notification bubbles
  const showDesktopNotification = (title, message) => {
    if (!settings.notifications) return;

    if (Notification.permission === 'granted') {
      new Notification(title, {
        body: message,
        icon: 'https://cdn-icons-png.flaticon.com/512/3233/3233483.png' // Fallback icon
      });
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          new Notification(title, { body: message });
        }
      });
    }
  };

  // ==========================================
  // 7. RENDER & UPDATE DASHBOARD
  // ==========================================
  const renderDashboard = () => {
    const stats = tracker.getStats();
    
    // 1. Focus Score
    const focusTime = stats.totalFocusTime;
    const awayTime = stats.totalAwayTime;
    const totalTime = focusTime + awayTime;
    
    let focusScore = 100;
    if (totalTime > 0) {
      focusScore = Math.round((focusTime / totalTime) * 100);
    }
    
    focusScoreValue.textContent = `${focusScore}%`;
    focusScoreBar.style.width = `${focusScore}%`;
    
    // 2. Count & Streak
    completedSessionsCount.textContent = stats.completedSessions;
    streakCount.textContent = stats.focusStreak;
    
    // 3. Countdown indicator
    const sessionsRemainingToLongBreak = 4 - (stats.completedSessions % 4);
    if (sessionsRemainingToLongBreak === 4 && stats.completedSessions > 0) {
      nextBreakCountdown.textContent = "Congrats! Take a well-earned Long Break.";
    } else {
      nextBreakCountdown.textContent = `${sessionsRemainingToLongBreak} focus session${sessionsRemainingToLongBreak > 1 ? 's' : ''} until long break`;
    }
    
    // 4. Focus Distributions
    totalActiveSessionTime.textContent = `${formatSecondsToHoursMins(stats.totalFocusTime)} tracked`;
    totalFocusTimeDisplay.textContent = formatSecondsToMMSS(stats.totalFocusTime);
    totalAwayTimeDisplay.textContent = formatSecondsToMMSS(stats.totalAwayTime);
    
    let focusPct = 100;
    let awayPct = 0;
    if (totalTime > 0) {
      focusPct = Math.round((focusTime / totalTime) * 100);
      awayPct = 100 - focusPct;
    }
    
    distFocusBar.style.width = `${focusPct}%`;
    distAwayBar.style.width = `${awayPct}%`;
    distFocusPct.textContent = `${focusPct}% Focused`;
    distAwayPct.textContent = `${awayPct}% Distracted`;

    // Render Daily Focus bar in Weekly Analytics dynamically (Mon-Sun)
    const dayIndex = new Date().getDay(); // 0 is Sunday, 1 is Monday... 6 is Saturday
    // In our HTML: index 0 = Mon, 1 = Tue, 2 = Wed, 3 = Thu, 4 = Fri, 5 = Sat, 6 = Sun
    const htmlIndex = dayIndex === 0 ? 6 : dayIndex - 1;
    const chartBars = document.querySelectorAll('.weekly-bar-chart .chart-bar');
    const chartLabels = document.querySelectorAll('.weekly-bar-chart span');
    
    // Reset active today styling on reload/re-render
    chartBars.forEach(bar => bar.classList.remove('today-bar'));
    chartLabels.forEach(lbl => lbl.classList.remove('active-day'));

    if (chartBars[htmlIndex] && chartLabels[htmlIndex]) {
      const minutesFocus = Math.round(stats.totalFocusTime / 60);
      // Cap height calculation against a target of 120 minutes of focus per day
      const percentage = Math.min((minutesFocus / 120) * 100, 100);
      // Ensure we preserve original mock heights for previous days for aesthetic variance
      chartBars[htmlIndex].style.height = `${Math.max(percentage, 5)}%`; // Minimum 5% to show active indicator
      chartBars[htmlIndex].classList.add('today-bar');
      chartLabels[htmlIndex].classList.add('active-day');
    }

    // 5. Activity Log Table
    if (stats.activityLogs.length === 0) {
      logBody.innerHTML = `
        <tr class="empty-log-row">
          <td colspan="4" class="text-center text-muted">No logs recorded yet. Start focusing!</td>
        </tr>
      `;
    } else {
      logBody.innerHTML = stats.activityLogs.map(log => {
        let tagClass = 'tag-system';
        if (log.type === 'session') tagClass = 'tag-session';
        if (log.type === 'distraction') tagClass = 'tag-distraction';
        
        const durationText = log.duration ? formatSecondsToHoursMins(log.duration) : '—';
        
        return `
          <tr>
            <td><span class="text-muted">${log.timestamp}</span></td>
            <td><span class="log-tag ${tagClass}">${log.type}</span></td>
            <td><strong>${log.event}</strong>: ${log.details}</td>
            <td>${durationText}</td>
          </tr>
        `;
      }).join('');
    }
  };

  // Change Timer Ring
  const setRingPercent = (percent) => {
    const offset = RING_CIRCUMFERENCE - (percent / 100) * RING_CIRCUMFERENCE;
    progressRing.style.strokeDashoffset = offset;
  };

  // Update Quotes
  const displayRandomQuote = () => {
    const randomIndex = Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length);
    const quote = MOTIVATIONAL_QUOTES[randomIndex];
    quoteText.textContent = `"${quote.text}"`;
    quoteAuthor.textContent = `— ${quote.author}`;
  };

  // Reset Timer UI values
  const setupTimerMode = (mode) => {
    currentMode = mode;
    
    // Clear styles
    timerCard.classList.remove('mode-focus', 'mode-shortBreak', 'mode-longBreak');
    modePills.forEach(pill => pill.classList.remove('active'));
    
    // Set UI Mode
    if (mode === 'focus') {
      timerCard.classList.add('mode-focus');
      document.querySelector('[data-mode="focus"]').classList.add('active');
      timerStatusDisplay.textContent = "Focus Time";
      secondsRemaining = settings.focus * 60;
    } else if (mode === 'shortBreak') {
      timerCard.classList.add('mode-shortBreak');
      document.querySelector('[data-mode="shortBreak"]').classList.add('active');
      timerStatusDisplay.textContent = "Short Break";
      secondsRemaining = settings.shortBreak * 60;
    } else if (mode === 'longBreak') {
      timerCard.classList.add('mode-longBreak');
      document.querySelector('[data-mode="longBreak"]').classList.add('active');
      timerStatusDisplay.textContent = "Long Break";
      secondsRemaining = settings.longBreak * 60;
    }
    
    totalDurationSeconds = secondsRemaining;
    timerTimeDisplay.textContent = formatSecondsToMMSS(secondsRemaining);
    setRingPercent(100);
    updateDocumentTitle();
  };

  const updateDocumentTitle = () => {
    const formatted = formatSecondsToMMSS(secondsRemaining);
    const modeLabel = currentMode === 'focus' ? 'Focus' : 'Break';
    
    if (document.visibilityState === 'visible') {
      if (timerIsRunning) {
        document.title = `(${formatted}) PomoFocus`;
      } else {
        document.title = "PomoFocus - Stay Productive";
      }
    }
  };

  // ==========================================
  // 8. TIMER RUN LOOP & LOGIC
  // ==========================================
  const tick = () => {
    if (!timerIsRunning) return;

    // Use absolute time diff calculation to avoid interval drift
    const currentTime = Date.now();
    const elapsedSeconds = Math.round((currentTime - lastTickTime) / 1000);
    
    if (elapsedSeconds >= 1) {
      secondsRemaining -= elapsedSeconds;
      lastTickTime = currentTime;
      
      // Record focus time if active
      if (currentMode === 'focus') {
        tracker.incrementFocusTime(elapsedSeconds);
      }

      if (secondsRemaining <= 0) {
        secondsRemaining = 0;
        timerTimeDisplay.textContent = "00:00";
        setRingPercent(0);
        handleTimerCompletion();
        return;
      }
      
      // Render Timer Output
      timerTimeDisplay.textContent = formatSecondsToMMSS(secondsRemaining);
      const percentRemaining = (secondsRemaining / totalDurationSeconds) * 100;
      setRingPercent(percentRemaining);
      updateDocumentTitle();
      
      // Save details periodically
      renderDashboard();
    }
  };

  const startTimer = () => {
    if (timerIsRunning) return;
    
    timerIsRunning = true;
    lastTickTime = Date.now();
    timerInterval = setInterval(tick, 1000);
    
    btnStart.disabled = true;
    btnPause.disabled = false;
    
    tracker.addLog('system', 'Timer Started', `Started ${currentMode} session.`);
    renderDashboard();
    updateDocumentTitle();
  };

  const pauseTimer = () => {
    if (!timerIsRunning) return;
    
    clearInterval(timerInterval);
    timerIsRunning = false;
    
    btnStart.disabled = false;
    btnPause.disabled = true;
    
    tracker.addLog('system', 'Timer Paused', `Paused ${currentMode} session.`);
    updateDocumentTitle();
    renderDashboard();
  };

  const resetTimer = () => {
    clearInterval(timerInterval);
    timerIsRunning = false;
    
    btnStart.disabled = false;
    btnPause.disabled = true;
    
    // Streak reset if focus timer is manually reset
    if (currentMode === 'focus' && secondsRemaining < totalDurationSeconds) {
      tracker.resetStreak();
    }
    
    tracker.addLog('system', 'Timer Reset', `Reset ${currentMode} session.`);
    setupTimerMode(currentMode);
    renderDashboard();
  };

  const handleTimerCompletion = () => {
    clearInterval(timerInterval);
    timerIsRunning = false;
    
    btnStart.disabled = false;
    btnPause.disabled = true;
    
    triggerNotificationAlert(currentMode);
    
    if (currentMode === 'focus') {
      const totalSessions = tracker.incrementSessions();
      showDesktopNotification("Session Complete!", "Great job! Time to take a break.");
      displayRandomQuote();
      
      // Auto-switch to breaks: long break every 4 sessions, otherwise short break
      if (totalSessions % 4 === 0) {
        setupTimerMode('longBreak');
      } else {
        setupTimerMode('shortBreak');
      }
    } else {
      // It was a break session
      showDesktopNotification("Break Over!", "Get ready to focus again.");
      setupTimerMode('focus');
    }
    
    renderDashboard();
  };

  // ==========================================
  // 9. PAGE VISIBILITY DISTRACTION TRACKER
  // ==========================================
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      // Tab lost focus
      if (timerIsRunning && currentMode === 'focus') {
        awayStartTime = Date.now();
        tracker.addLog('distraction', 'Switch Event', 'User left the active focus window.');
      }
      
      document.title = "⚠ Come Back to Focus!";
    } else {
      // Tab gained focus
      if (awayStartTime !== null) {
        const timeAway = Math.round((Date.now() - awayStartTime) / 1000);
        awayStartTime = null;
        
        if (timeAway > 0) {
          tracker.incrementAwayTime(timeAway);
          tracker.addLog('distraction', 'Return Event', 'User returned to active window.', timeAway);
        }
      }
      
      updateDocumentTitle();
      renderDashboard();
    }
  });

  // ==========================================
  // 10. MODAL & THEME CONTROLLER
  // ==========================================
  
  // Modal toggle open/close
  const toggleModal = (show) => {
    if (show) {
      settingsModal.classList.add('active');
    } else {
      settingsModal.classList.remove('active');
    }
  };

  settingsBtn.addEventListener('click', () => toggleModal(true));
  settingsClose.addEventListener('click', () => toggleModal(false));
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) toggleModal(false);
  });

  // Save Modal Settings
  settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    settings.focus = parseInt(inputFocus.value) || 25;
    settings.shortBreak = parseInt(inputShortBreak.value) || 5;
    settings.longBreak = parseInt(inputLongBreak.value) || 15;
    settings.sound = inputSound.checked;
    settings.notifications = inputNotifications.checked;
    
    saveSettings();
    toggleModal(false);
    
    tracker.addLog('system', 'Settings Updated', 'Timer values and preferences saved.');
    
    // Request desktop notifications if enabled
    if (settings.notifications && Notification.permission !== 'granted') {
      Notification.requestPermission();
    }
    
    // Reload timer state with new default lengths
    resetTimer();
  });

  // Reset defaults
  settingsResetBtn.addEventListener('click', () => {
    inputFocus.value = 25;
    inputShortBreak.value = 5;
    inputLongBreak.value = 15;
    inputSound.checked = true;
    inputNotifications.checked = false;
  });

  // Dark/Light Theme Handler
  const initTheme = () => {
    const savedTheme = localStorage.getItem('pomofocus_theme');
    if (savedTheme === 'light') {
      document.body.classList.remove('dark-mode');
      document.body.classList.add('light-mode');
    } else {
      document.body.classList.add('dark-mode');
      document.body.classList.remove('light-mode');
    }
  };

  themeToggle.addEventListener('click', () => {
    if (document.body.classList.contains('dark-mode')) {
      document.body.classList.remove('dark-mode');
      document.body.classList.add('light-mode');
      localStorage.setItem('pomofocus_theme', 'light');
      tracker.addLog('system', 'Theme Change', 'Switched to Light Theme.');
    } else {
      document.body.classList.add('dark-mode');
      document.body.classList.remove('light-mode');
      localStorage.setItem('pomofocus_theme', 'dark');
      tracker.addLog('system', 'Theme Change', 'Switched to Dark Theme.');
    }
    renderDashboard();
  });

  // ==========================================
  // 11. DATA EXPORT & RESET LOGS
  // ==========================================
  btnExport.addEventListener('click', () => {
    const stats = tracker.getStats();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(stats, null, 2));
    
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `pomofocus-analytics-${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    
    tracker.addLog('system', 'Export Success', 'Focus data JSON downloaded successfully.');
    renderDashboard();
  });

  btnClear.addEventListener('click', () => {
    if (confirm('Are you sure you want to clear all focus statistics, streaks, and activity logs? This action is permanent.')) {
      tracker.clearAll();
      resetTimer();
      renderDashboard();
    }
  });

  // ==========================================
  // 12. INITIALIZATION
  // ==========================================
  loadSettings();
  initTheme();
  setupTimerMode('focus');
  renderDashboard();
  displayRandomQuote();
  
  // Register manual Mode Pill switches
  modePills.forEach(pill => {
    pill.addEventListener('click', (e) => {
      const clickedMode = e.target.getAttribute('data-mode');
      if (clickedMode !== currentMode) {
        // Pause timer if switches mode manually
        pauseTimer();
        setupTimerMode(clickedMode);
        tracker.addLog('system', 'Mode Switch', `Switched mode to ${clickedMode} manually.`);
        renderDashboard();
      }
    });
  });

  // Button Listeners
  btnStart.addEventListener('click', startTimer);
  btnPause.addEventListener('click', pauseTimer);
  btnReset.addEventListener('click', resetTimer);

  // Initialize Lucide SVG Icons
  lucide.createIcons();

});
