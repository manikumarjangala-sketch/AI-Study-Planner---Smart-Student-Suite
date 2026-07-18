/* ==========================================================================
   AI STUDY PLANNER - CENTRAL APPLICATION CONTROLLER (main.js)
   ========================================================================== */

// --- GLOBAL APPLICATION STATE ---
let state = {
    subjects: [
        { id: "sub-1", name: "Mathematics", color: "#3b82f6" },
        { id: "sub-2", name: "Physics", color: "#8b5cf6" },
        { id: "sub-3", name: "Programming", color: "#10b981" }
    ],
    tasks: [
        { id: "task-1", title: "Complete calculus assignment", subjectId: "sub-1", difficulty: "hard", priority: "high", duration: 60, completed: false },
        { id: "task-2", title: "Read electromagnetism chapter", subjectId: "sub-2", difficulty: "medium", priority: "medium", duration: 45, completed: false },
        { id: "task-3", title: "Write binary search algorithm", subjectId: "sub-3", difficulty: "easy", priority: "low", duration: 30, completed: true }
    ],
    timetable: [
        { id: "slot-1", subjectId: "sub-1", day: "monday", time: "09:00", duration: 1 },
        { id: "slot-2", subjectId: "sub-2", day: "wednesday", time: "11:00", duration: 1 },
        { id: "slot-3", subjectId: "sub-3", day: "friday", time: "14:00", duration: 2 }
    ],
    timer: {
        pomo: 25,
        short: 5,
        long: 15,
        isRunning: false,
        timeRemaining: 1500, // 25 mins in seconds
        currentMode: "pomodoro", // pomodoro, short, long
        activeTaskId: "",
        intervalId: null
    },
    gamification: {
        level: 1,
        xp: 20,
        streak: 3,
        lastActiveDate: null,
        focusHistory: [
            { date: "2026-07-12", duration: 50 },
            { date: "2026-07-13", duration: 75 },
            { date: "2026-07-14", duration: 25 },
            { date: "2026-07-15", duration: 100 }
        ]
    },
    theme: "dark",
    notificationsEnabled: false,
    chatHistory: [
        { sender: "bot", text: "Hi! I'm your **StudyAI Coach**. I analyze your current tasks, subjects, and study schedule to optimize your productivity. Feel free to ask me for advice or request an AI auto-schedule!", time: "Just now" }
    ]
};

// --- INITIALIZE FROM LOCALSTORAGE ---
function loadStateFromStorage() {
    const savedState = localStorage.getItem("study_ai_planner_state");
    if (savedState) {
        try {
            const parsed = JSON.parse(savedState);
            // Deep copy to ensure structural safety
            if (parsed.subjects) state.subjects = parsed.subjects;
            if (parsed.tasks) state.tasks = parsed.tasks;
            if (parsed.timetable) state.timetable = parsed.timetable;
            if (parsed.timer) {
                state.timer.pomo = parsed.timer.pomo || 25;
                state.timer.short = parsed.timer.short || 5;
                state.timer.long = parsed.timer.long || 15;
                state.timer.currentMode = "pomodoro";
                state.timer.timeRemaining = state.timer.pomo * 60;
                state.timer.isRunning = false;
                state.timer.activeTaskId = "";
            }
            if (parsed.gamification) state.gamification = parsed.gamification;
            if (parsed.theme) state.theme = parsed.theme;
            if (parsed.notificationsEnabled !== undefined) state.notificationsEnabled = parsed.notificationsEnabled;
            if (parsed.chatHistory) state.chatHistory = parsed.chatHistory;
        } catch (e) {
            console.error("Error loading localStorage state, using default:", e);
        }
    }
}

function saveStateToStorage() {
    localStorage.setItem("study_ai_planner_state", JSON.stringify(state));
}

// --- STATE UTILITIES & HELPERS ---
function addXP(amount) {
    state.gamification.xp += amount;
    const nextLevelXP = state.gamification.level * 100;
    
    showToast("XP Earned!", `+${amount} XP Gained! Keep focusing.`, "success");
    
    if (state.gamification.xp >= nextLevelXP) {
        state.gamification.xp -= nextLevelXP;
        state.gamification.level += 1;
        triggerLevelUpCelebration();
    }
    
    saveStateToStorage();
    renderGamificationStats();
    updateDashboardStats();
    renderAchievements();
}

function triggerLevelUpCelebration() {
    showToast("LEVEL UP! 🎉", `Congratulations! You've reached Level ${state.gamification.level}!`, "success");
    if (typeof confetti === "function") {
        confetti({
            particleCount: 150,
            spread: 80,
            origin: { y: 0.6 }
        });
    }
}

// Check study streak validity
function checkStreak() {
    const today = new Date().toISOString().split('T')[0];
    if (state.gamification.lastActiveDate) {
        const lastDate = new Date(state.gamification.lastActiveDate);
        const currentDate = new Date(today);
        const diffTime = Math.abs(currentDate - lastDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays === 1) {
            state.gamification.streak += 1;
            showToast("Streak Continued! 🔥", `You are on a ${state.gamification.streak} day study streak!`, "success");
        } else if (diffDays > 1) {
            state.gamification.streak = 1;
            showToast("New Streak! 🚀", `Let's start a fresh study streak today!`, "warning");
        }
    } else {
        state.gamification.streak = 1;
    }
    state.gamification.lastActiveDate = today;
    saveStateToStorage();
    document.getElementById("streak-count").innerText = state.gamification.streak;
}

// --- WEB AUDIO PROCEDURAL SYNTH ENGINE ---
// Synthesizes high-quality ambient soundscapes directly in the browser. No mp3 downloads needed!
class ProceduralAudioEngine {
    constructor() {
        this.ctx = null;
        this.currentSource = null;
        this.ambientType = "none";
        this.volume = 0.5;
        this.nodes = {};
        this.isMuted = true;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === "suspended") {
            this.ctx.resume();
        }
    }

    setVolume(value) {
        this.volume = parseFloat(value);
        if (this.nodes.gainNode) {
            this.nodes.gainNode.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
        }
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.nodes.gainNode) {
            this.nodes.gainNode.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
        }
        return this.isMuted;
    }

    stop() {
        if (this.currentSource) {
            try { this.currentSource.stop(); } catch(e) {}
            this.currentSource = null;
        }
        if (this.nodes.lofiInterval) {
            clearInterval(this.nodes.lofiInterval);
            this.nodes.lofiInterval = null;
        }
        this.ambientType = "none";
    }

    // Creates white noise buffer for rain/waves/noise
    createNoiseBuffer() {
        const bufferSize = 2 * this.ctx.sampleRate;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }
        return noiseBuffer;
    }

    playAmbient(type) {
        this.init();
        this.stop();
        this.ambientType = type;

        if (type === "none") return;

        // Base output routing
        this.nodes.gainNode = this.ctx.createGain();
        this.nodes.gainNode.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
        this.nodes.gainNode.connect(this.ctx.destination);

        const noiseBuffer = this.createNoiseBuffer();

        if (type === "white") {
            const noiseNode = this.ctx.createBufferSource();
            noiseNode.buffer = noiseBuffer;
            noiseNode.loop = true;
            noiseNode.connect(this.nodes.gainNode);
            noiseNode.start();
            this.currentSource = noiseNode;
        } 
        else if (type === "rain") {
            const noiseNode = this.ctx.createBufferSource();
            noiseNode.buffer = noiseBuffer;
            noiseNode.loop = true;

            // Soft Lowpass Filter for rainy muffled environment
            const lpFilter = this.ctx.createBiquadFilter();
            lpFilter.type = "lowpass";
            lpFilter.frequency.setValueAtTime(800, this.ctx.currentTime);
            
            // Bandpass filter for crackling rain drop details
            const bpFilter = this.ctx.createBiquadFilter();
            bpFilter.type = "bandpass";
            bpFilter.frequency.setValueAtTime(1200, this.ctx.currentTime);
            bpFilter.Q.setValueAtTime(1, this.ctx.currentTime);

            noiseNode.connect(lpFilter);
            lpFilter.connect(this.nodes.gainNode);
            noiseNode.start();
            this.currentSource = noiseNode;
        } 
        else if (type === "waves") {
            const noiseNode = this.ctx.createBufferSource();
            noiseNode.buffer = noiseBuffer;
            noiseNode.loop = true;

            const lpFilter = this.ctx.createBiquadFilter();
            lpFilter.type = "lowpass";
            lpFilter.frequency.setValueAtTime(300, this.ctx.currentTime);

            const waveGain = this.ctx.createGain();
            waveGain.gain.setValueAtTime(0.3, this.ctx.currentTime);

            // Slow LFO to simulate rolling ocean waves (approx 0.15Hz - 8s periods)
            const lfo = this.ctx.createOscillator();
            lfo.type = "sine";
            lfo.frequency.setValueAtTime(0.12, this.ctx.currentTime);
            
            const lfoGain = this.ctx.createGain();
            lfoGain.gain.setValueAtTime(0.2, this.ctx.currentTime);

            lfo.connect(lfoGain);
            lfoGain.connect(waveGain.gain);
            noiseNode.connect(lpFilter);
            lpFilter.connect(waveGain);
            waveGain.connect(this.nodes.gainNode);
            
            lfo.start();
            noiseNode.start();
            
            this.currentSource = noiseNode;
            this.nodes.lfo = lfo;
        } 
        else if (type === "lofi") {
            // Procedural Lo-Fi Chords & Soft Kick loops
            // 75 BPM -> 0.8s per beat
            let beat = 0;
            const chords = [
                [261.63, 329.63, 392.00, 493.88], // Cmaj7
                [349.23, 440.00, 523.25, 659.25], // Fmaj7
                [293.66, 349.23, 440.00, 587.33], // Dmin7
                [329.63, 392.00, 493.88, 587.33]  // Emin7
            ];

            const playLofiStep = () => {
                const stepTime = this.ctx.currentTime;
                
                // 1. Synthesize soft kick drum on beat 0 and 2
                if (beat % 2 === 0) {
                    const kickOsc = this.ctx.createOscillator();
                    const kickGain = this.ctx.createGain();
                    kickOsc.connect(kickGain);
                    kickGain.connect(this.nodes.gainNode);

                    kickOsc.frequency.setValueAtTime(150, stepTime);
                    kickOsc.frequency.exponentialRampToValueAtTime(0.01, stepTime + 0.3);
                    kickGain.gain.setValueAtTime(0.5, stepTime);
                    kickGain.gain.exponentialRampToValueAtTime(0.001, stepTime + 0.3);

                    kickOsc.start(stepTime);
                    kickOsc.stop(stepTime + 0.3);
                }

                // 2. Synthesize gentle chords on step 0
                if (beat === 0) {
                    const chord = chords[Math.floor(Math.random() * chords.length)];
                    chord.forEach((freq) => {
                        const osc = this.ctx.createOscillator();
                        const oscGain = this.ctx.createGain();
                        
                        // Low-pass filter for cozy muffled lofi feel
                        const filter = this.ctx.createBiquadFilter();
                        filter.type = "lowpass";
                        filter.frequency.setValueAtTime(450, stepTime);

                        osc.type = "triangle";
                        osc.frequency.setValueAtTime(freq, stepTime);
                        
                        // Humanized slow attack and long decay
                        oscGain.gain.setValueAtTime(0, stepTime);
                        oscGain.gain.linearRampToValueAtTime(0.06, stepTime + 0.5);
                        oscGain.gain.exponentialRampToValueAtTime(0.001, stepTime + 3.0);

                        osc.connect(oscGain);
                        oscGain.connect(filter);
                        filter.connect(this.nodes.gainNode);

                        osc.start(stepTime);
                        osc.stop(stepTime + 3.1);
                    });
                }

                beat = (beat + 1) % 4;
            };

            playLofiStep();
            this.nodes.lofiInterval = setInterval(playLofiStep, 800);
        }
    }

    // Play synthesized bell alarm
    playAlarm() {
        this.init();
        const alarmTime = this.ctx.currentTime;
        const frequencies = [523.25, 659.25, 783.99, 1046.50]; // Beautiful C Major Arpeggio
        
        frequencies.forEach((freq, index) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, alarmTime + index * 0.15);
            
            gain.gain.setValueAtTime(0, alarmTime + index * 0.15);
            gain.gain.linearRampToValueAtTime(0.2, alarmTime + index * 0.15 + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, alarmTime + index * 0.15 + 0.8);
            
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start(alarmTime + index * 0.15);
            osc.stop(alarmTime + index * 0.15 + 0.9);
        });
    }
}

const audioEngine = new ProceduralAudioEngine();

// --- IN-APP TOAST NOTIFICATIONS ---
function showToast(title, message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;

    let icon = "fa-info-circle";
    if (type === "success") icon = "fa-check-circle";
    if (type === "warning") icon = "fa-triangle-exclamation";
    if (type === "danger") icon = "fa-circle-xmark";

    toast.innerHTML = `
        <i class="fa-solid ${icon} toast-icon"></i>
        <div class="toast-content">
            <h4 class="toast-title">${title}</h4>
            <p class="toast-desc">${message}</p>
        </div>
        <button class="toast-close">&times;</button>
    `;

    container.appendChild(toast);

    // Toast Slide-In cleanup timer
    const removeToast = () => {
        toast.style.transform = "translateX(120%)";
        setTimeout(() => toast.remove(), 300);
    };

    toast.querySelector(".toast-close").addEventListener("click", removeToast);
    setTimeout(removeToast, 5000); // Auto remove after 5 seconds

    // Standard Browser Push Notification driver
    if (state.notificationsEnabled && Notification.permission === "granted") {
        try {
            new Notification(title, { body: message });
        } catch(e) {
            console.error("Browser push error:", e);
        }
    }
}

// Initialize Browser Notification Permissions
function initNotificationPermission() {
    const btn = document.getElementById("btn-notifications");
    if (!btn) return;

    // Check current state
    if (Notification.permission === "granted" && state.notificationsEnabled) {
        btn.querySelector("i").className = "fa-solid fa-bell";
    } else {
        btn.querySelector("i").className = "fa-solid fa-bell-slash";
    }

    btn.addEventListener("click", () => {
        if (Notification.permission !== "granted") {
            Notification.requestPermission().then(permission => {
                if (permission === "granted") {
                    state.notificationsEnabled = true;
                    btn.querySelector("i").className = "fa-solid fa-bell";
                    showToast("Notifications Enabled 🔔", "Push notifications are now activated!", "success");
                } else {
                    state.notificationsEnabled = false;
                    btn.querySelector("i").className = "fa-solid fa-bell-slash";
                    showToast("Permission Denied", "Using fallback in-app notifications only.", "warning");
                }
                saveStateToStorage();
            });
        } else {
            state.notificationsEnabled = !state.notificationsEnabled;
            btn.querySelector("i").className = state.notificationsEnabled ? "fa-solid fa-bell" : "fa-solid fa-bell-slash";
            showToast(
                state.notificationsEnabled ? "Notifications On 🔔" : "Notifications Muted 🔕",
                state.notificationsEnabled ? "Push notifications are active." : "Push notifications are disabled.",
                "info"
            );
            saveStateToStorage();
        }
    });
}

// --- DYNAMIC VIEW SWITCHING (TAB SPA ENGINE) ---
function initTabNavigation() {
    const navItems = document.querySelectorAll(".nav-item");
    const views = document.querySelectorAll(".tab-view");
    const viewTitle = document.getElementById("current-view-title");

    navItems.forEach(item => {
        item.addEventListener("click", (e) => {
            e.preventDefault();
            const targetTab = item.getAttribute("data-tab");

            // Update Nav State
            navItems.forEach(n => n.classList.remove("active"));
            item.classList.add("active");

            // Update Viewport Visible Area
            views.forEach(v => v.classList.remove("active"));
            const targetView = document.getElementById(`view-${targetTab}`);
            if (targetView) targetView.classList.add("active");

            // Update Header Name
            const titlesMap = {
                "dashboard": "Dashboard Overview",
                "timetable": "Smart Weekly Timetable",
                "planner": "Subject-Wise Planner & Task Manager",
                "pomodoro": "Pomodoro Focus Chamber",
                "ai-coach": "StudyAI Personal Coach",
                "analytics": "Analytics & Performance Reports"
            };
            if (viewTitle) viewTitle.innerText = titlesMap[targetTab] || "StudyAI Suite";

            // Sync layout requirements on tab open
            if (targetTab === "analytics") {
                renderCharts();
            } else if (targetTab === "timetable") {
                renderTimetableSlots();
            }

            // Mute body scroll when chatbot window is active (adjust UI height)
            if (targetTab === "ai-coach") {
                document.getElementById("chat-messages-container").scrollTop = 99999;
            }
        });
    });

    // Make CTA buttons link correctly
    document.getElementById("btn-go-to-coach").addEventListener("click", () => {
        document.querySelector('[data-tab="ai-coach"]').click();
    });
}

// --- THEME SWITCH ENGINE ---
function initThemeEngine() {
    const body = document.body;
    const btn = document.getElementById("btn-theme-toggle");

    // Apply storage setting
    if (state.theme === "light") {
        body.classList.remove("dark-theme");
        body.classList.add("light-theme");
        btn.querySelector("i").className = "fa-solid fa-sun";
    } else {
        body.classList.remove("light-theme");
        body.classList.add("dark-theme");
        btn.querySelector("i").className = "fa-solid fa-moon";
    }

    btn.addEventListener("click", () => {
        if (body.classList.contains("dark-theme")) {
            body.classList.replace("dark-theme", "light-theme");
            btn.querySelector("i").className = "fa-solid fa-sun";
            state.theme = "light";
            showToast("Light Mode Activated ☀️", "Bright, high-contrast setup enabled.", "info");
        } else {
            body.classList.replace("light-theme", "dark-theme");
            btn.querySelector("i").className = "fa-solid fa-moon";
            state.theme = "dark";
            showToast("Dark Mode Activated 🌙", "Sleek, low-light glassmorphism active.", "info");
        }
        saveStateToStorage();
        // Redraw charts with theme alignment
        if (document.getElementById("view-analytics").classList.contains("active")) {
            renderCharts();
        }
    });
}

// --- GAMIFICATION & PROFILE SYSTEM ---
function renderGamificationStats() {
    const level = state.gamification.level;
    const xp = state.gamification.xp;
    const nextLevelXP = level * 100;
    const progressPercent = (xp / nextLevelXP) * 100;

    document.getElementById("user-level").innerText = level;
    document.getElementById("user-xp").innerText = xp;
    document.getElementById("next-level-xp").innerText = nextLevelXP;
    document.getElementById("xp-progress").style.width = `${progressPercent}%`;
}

// --- SUBJECT PLANNER & TASKS CONTROLLER ---
let activeSubjectFilter = "all";

function initSubjectPlanner() {
    const btnAddSub = document.getElementById("btn-add-subject");
    const subForm = document.getElementById("subject-form");
    const btnSaveSub = document.getElementById("btn-save-subject");
    const btnCancelSub = document.getElementById("btn-cancel-subject");
    const inputSubName = document.getElementById("input-subject-name");
    
    // Choose active color block
    const colorDots = document.querySelectorAll(".color-picker-group .color-dot");
    let selectedColor = "#3b82f6"; // Default blue

    colorDots.forEach(dot => {
        dot.addEventListener("click", () => {
            colorDots.forEach(d => d.classList.remove("active"));
            dot.classList.add("active");
            selectedColor = dot.getAttribute("data-color");
        });
    });

    btnAddSub.addEventListener("click", () => {
        subForm.classList.remove("d-none");
        inputSubName.focus();
    });

    btnCancelSub.addEventListener("click", () => {
        subForm.classList.add("d-none");
        inputSubName.value = "";
    });

    btnSaveSub.addEventListener("click", () => {
        const name = inputSubName.value.trim();
        if (!name) {
            showToast("Invalid Input", "Please enter a subject name.", "warning");
            return;
        }

        const id = "sub-" + Date.now();
        state.subjects.push({ id, name, color: selectedColor });
        saveStateToStorage();
        
        subForm.classList.add("d-none");
        inputSubName.value = "";
        
        showToast("Subject Created 📚", `"${name}" has been added to your curriculum.`, "success");
        renderSubjects();
        syncSubjectDropdowns();
        addXP(10);
    });

    // Task Form Inline Panel Toggle
    const btnAddTask = document.getElementById("btn-add-task");
    const taskForm = document.getElementById("task-form-panel");
    const btnCancelTask = document.getElementById("btn-cancel-task");
    const btnSaveTask = document.getElementById("btn-save-task");

    btnAddTask.addEventListener("click", () => {
        if (state.subjects.length === 0) {
            showToast("No Subjects", "Please create a subject before adding tasks.", "warning");
            return;
        }
        taskForm.classList.remove("d-none");
    });

    btnCancelTask.addEventListener("click", () => {
        taskForm.classList.add("d-none");
        clearTaskFormInputs();
    });

    btnSaveTask.addEventListener("click", () => {
        const title = document.getElementById("task-title").value.trim();
        const subjectId = document.getElementById("task-subject").value;
        const difficulty = document.getElementById("task-difficulty").value;
        const priority = document.getElementById("task-priority").value;
        const duration = parseInt(document.getElementById("task-duration").value);

        if (!title) {
            showToast("Invalid Input", "Please describe your study task.", "warning");
            return;
        }

        const newTask = {
            id: "task-" + Date.now(),
            title,
            subjectId,
            difficulty,
            priority,
            duration: duration || 45,
            completed: false
        };

        state.tasks.push(newTask);
        saveStateToStorage();
        
        taskForm.classList.add("d-none");
        clearTaskFormInputs();
        
        showToast("Task Scheduled ✅", `"${title}" has been saved.`, "success");
        renderTasks();
        renderSubjects(); // Sync totals count
        updateDashboardStats();
        addXP(15);
    });

    // Filter selector bindings
    document.querySelectorAll(".task-filters .filter-tab").forEach(tab => {
        tab.addEventListener("click", () => {
            document.querySelectorAll(".task-filters .filter-tab").forEach(t => t.classList.remove("active"));
            tab.classList.add("active");
            renderTasks();
        });
    });

    renderSubjects();
    renderTasks();
    syncSubjectDropdowns();
}

function clearTaskFormInputs() {
    document.getElementById("task-title").value = "";
    document.getElementById("task-duration").value = "45";
}

function syncSubjectDropdowns() {
    const taskSubSel = document.getElementById("task-subject");
    const modalSubSel = document.getElementById("slot-subject");
    const focusTaskSel = document.getElementById("select-focus-task");

    if (!taskSubSel || !modalSubSel) return;

    // Populate task panel dropdown
    taskSubSel.innerHTML = state.subjects.map(s => `<option value="${s.id}">${s.name}</option>`).join("");
    
    // Populate calendar modal dropdown
    modalSubSel.innerHTML = state.subjects.map(s => `<option value="${s.id}">${s.name}</option>`).join("");

    // Populate focus panel linked tasks dropdown
    focusTaskSel.innerHTML = `<option value="">General Focus / No Task</option>` + 
        state.tasks.filter(t => !t.completed).map(t => `<option value="${t.id}">${t.title}</option>`).join("");
}

function renderSubjects() {
    const container = document.getElementById("subjects-list-container");
    if (!container) return;

    let html = `
        <div class="subject-item-btn ${activeSubjectFilter === "all" ? "active" : ""}" data-subject-id="all">
            <span class="subject-color-marker" style="background-color: #a8a8a8;"></span>
            <span class="subject-title">All Subjects</span>
            <span class="subject-count">${state.tasks.length}</span>
        </div>
    `;

    state.subjects.forEach(sub => {
        const count = state.tasks.filter(t => t.subjectId === sub.id).length;
        html += `
            <div class="subject-item-btn ${activeSubjectFilter === sub.id ? "active" : ""}" data-subject-id="${sub.id}">
                <span class="subject-color-marker" style="background-color: ${sub.color};"></span>
                <span class="subject-title">${sub.name}</span>
                <span class="subject-count">${count}</span>
                <button class="subject-delete-btn" data-sub-id="${sub.id}"><i class="fa-solid fa-trash-can"></i></button>
            </div>
        `;
    });

    container.innerHTML = html;

    // Filter selection bindings
    container.querySelectorAll(".subject-item-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
            // Stop bubble on click delete
            if (e.target.closest(".subject-delete-btn")) return;

            const id = btn.getAttribute("data-subject-id");
            activeSubjectFilter = id;
            
            container.querySelectorAll(".subject-item-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");

            // Update Tasks panel title
            const sub = state.subjects.find(s => s.id === id);
            document.getElementById("planner-tasks-title").innerText = sub ? `Tasks - ${sub.name}` : "Tasks - All Subjects";
            
            renderTasks();
        });
    });

    // Subject Delete handlers
    container.querySelectorAll(".subject-delete-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const subId = btn.getAttribute("data-sub-id");
            const sub = state.subjects.find(s => s.id === subId);
            
            if (confirm(`Deleting "${sub.name}" will remove all its linked tasks and timetable slots. Proceed?`)) {
                state.subjects = state.subjects.filter(s => s.id !== subId);
                state.tasks = state.tasks.filter(t => t.subjectId !== subId);
                state.timetable = state.timetable.filter(s => s.subjectId !== subId);
                
                if (activeSubjectFilter === subId) activeSubjectFilter = "all";
                
                saveStateToStorage();
                renderSubjects();
                renderTasks();
                renderTimetableSlots();
                syncSubjectDropdowns();
                updateDashboardStats();
                showToast("Subject Deleted", `"${sub.name}" removed successfully.`, "info");
            }
        });
    });
}

function renderTasks() {
    const container = document.getElementById("tasks-list-container");
    if (!container) return;

    // Get filter states
    const activeFilterTab = document.querySelector(".task-filters .filter-tab.active").getAttribute("data-filter");
    
    // Perform data filters
    let filtered = state.tasks;
    if (activeSubjectFilter !== "all") {
        filtered = filtered.filter(t => t.subjectId === activeSubjectFilter);
    }
    if (activeFilterTab === "pending") {
        filtered = filtered.filter(t => !t.completed);
    } else if (activeFilterTab === "completed") {
        filtered = filtered.filter(t => t.completed);
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-list-check" style="font-size: 2rem; margin-bottom: 0.5rem;"></i>
                <p>No tasks matching current filter.</p>
            </div>
        `;
        return;
    }

    let html = "";
    filtered.forEach(task => {
        const sub = state.subjects.find(s => s.id === task.subjectId);
        const subColor = sub ? sub.color : "#a8a8a8";
        const subName = sub ? sub.name : "Unlinked";

        html += `
            <div class="task-item ${task.completed ? "completed" : ""}" data-task-id="${task.id}">
                <div class="task-item-left">
                    <div class="task-checkbox-custom">
                        ${task.completed ? '<i class="fa-solid fa-check"></i>' : ''}
                    </div>
                    <div class="task-details">
                        <span class="task-item-name">${task.title}</span>
                        <div class="task-badges">
                            <span class="badge-tag sub-badge" style="border-left: 3px solid ${subColor};">${subName}</span>
                            <span class="badge-tag ${task.difficulty}-badge">${task.difficulty}</span>
                            <span class="badge-tag ${task.priority}-priority">${task.priority} Priority</span>
                        </div>
                    </div>
                </div>
                <div class="task-item-right">
                    <span class="task-est-duration"><i class="fa-regular fa-clock"></i> ${task.duration}m</span>
                    <button class="task-delete-btn-action" data-task-id="${task.id}" title="Delete Task">
                        <i class="fa-regular fa-trash-can"></i>
                    </button>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;

    // Checkbox toggling handler
    container.querySelectorAll(".task-checkbox-custom").forEach(chk => {
        chk.addEventListener("click", () => {
            const item = chk.closest(".task-item");
            const taskId = item.getAttribute("data-task-id");
            const task = state.tasks.find(t => t.id === taskId);

            task.completed = !task.completed;
            item.classList.toggle("completed");
            
            saveStateToStorage();
            
            if (task.completed) {
                showToast("Task Finished! 🎯", `"${task.title}" is checked off.`, "success");
                addXP(20);
            } else {
                showToast("Task Restored", `"${task.title}" marked as pending.`, "info");
            }

            renderTasks();
            renderSubjects(); // Update totals counts
            syncSubjectDropdowns();
            updateDashboardStats();
        });
    });

    // Task Delete Handler
    container.querySelectorAll(".task-delete-btn-action").forEach(btn => {
        btn.addEventListener("click", () => {
            const taskId = btn.getAttribute("data-task-id");
            const task = state.tasks.find(t => t.id === taskId);
            
            state.tasks = state.tasks.filter(t => t.id !== taskId);
            saveStateToStorage();
            
            showToast("Task Deleted", `"${task.title}" removed.`, "info");
            renderTasks();
            renderSubjects();
            syncSubjectDropdowns();
            updateDashboardStats();
        });
    });
}

// --- SMART TIMETABLE CONTROLLER ---
function initTimetable() {
    const slotsGrid = document.getElementById("timetable-slots-grid");
    const modal = document.getElementById("schedule-modal");
    const btnShowModal = document.getElementById("btn-add-schedule-modal");
    const btnCloseModal = document.getElementById("btn-close-schedule-modal");
    const btnCancelModal = document.getElementById("btn-cancel-schedule-modal");
    const btnSaveModal = document.getElementById("btn-save-schedule-modal");

    // Modal togglers
    btnShowModal.addEventListener("click", () => {
        if (state.subjects.length === 0) {
            showToast("No Subjects Found", "Create a subject first before adding classes.", "warning");
            return;
        }
        modal.classList.remove("d-none");
    });

    const hideModal = () => modal.classList.add("d-none");
    btnCloseModal.addEventListener("click", hideModal);
    btnCancelModal.addEventListener("click", hideModal);

    // Save manually configured study block
    btnSaveModal.addEventListener("click", () => {
        const subjectId = document.getElementById("slot-subject").value;
        const day = document.getElementById("slot-day").value;
        const time = document.getElementById("slot-time").value;
        const duration = parseInt(document.getElementById("slot-duration").value);

        // Check if there is an overlapping slot
        const overlap = state.timetable.find(s => s.day === day && s.time === time);
        if (overlap) {
            showToast("Overlap Warning ⚠️", "There is already a study block scheduled for this time.", "warning");
            return;
        }

        const newSlot = {
            id: "slot-" + Date.now(),
            subjectId,
            day,
            time,
            duration
        };

        state.timetable.push(newSlot);
        saveStateToStorage();
        hideModal();
        
        showToast("Slot Scheduled 📅", "Timetable updated.", "success");
        renderTimetableSlots();
        updateDashboardStats();
    });

    // Clear Timetable
    document.getElementById("btn-clear-timetable").addEventListener("click", () => {
        if (confirm("Are you sure you want to clear your entire timetable?")) {
            state.timetable = [];
            saveStateToStorage();
            renderTimetableSlots();
            updateDashboardStats();
            showToast("Timetable Cleared", "All weekly blocks have been removed.", "info");
        }
    });

    // AI AUTO-SCHEDULER ALGORITHM
    // Automatically schedules pending planner tasks into free blocks throughout the week.
    document.getElementById("btn-ai-schedule").addEventListener("click", () => {
        const pendingTasks = state.tasks.filter(t => !t.completed);
        
        if (pendingTasks.length === 0) {
            showToast("AI Auto-Scheduler", "You have no pending tasks to schedule!", "info");
            return;
        }

        // Sort tasks: Priority (High->Med->Low) then Difficulty (Hard->Med->Easy)
        const priorityVal = { "high": 3, "medium": 2, "low": 1 };
        const difficultyVal = { "hard": 3, "medium": 2, "easy": 1 };

        const sortedTasks = [...pendingTasks].sort((a, b) => {
            const pDiff = priorityVal[b.priority] - priorityVal[a.priority];
            if (pDiff !== 0) return pDiff;
            return difficultyVal[b.difficulty] - difficultyVal[a.difficulty];
        });

        // Search boundaries
        const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
        const times = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"];

        let scheduledCount = 0;

        // Iterate sorted tasks and place them in first open slot
        for (const task of sortedTasks) {
            let placed = false;
            
            // Check if task is already in the timetable
            const alreadyScheduled = state.timetable.some(slot => slot.taskId === task.id);
            if (alreadyScheduled) continue;

            for (const day of days) {
                if (placed) break;
                
                for (const time of times) {
                    // Check if hour is free
                    const exists = state.timetable.some(s => {
                        const slotHour = parseInt(s.time.split(":")[0]);
                        const checkHour = parseInt(time.split(":")[0]);
                        return s.day === day && checkHour >= slotHour && checkHour < (slotHour + s.duration);
                    });

                    if (!exists) {
                        // Slot is open! Let's insert slot
                        state.timetable.push({
                            id: "slot-" + Date.now() + "-" + scheduledCount,
                            subjectId: task.subjectId,
                            taskId: task.id,
                            day,
                            time,
                            duration: 1
                        });
                        placed = true;
                        scheduledCount++;
                        break;
                    }
                }
            }
        }

        if (scheduledCount > 0) {
            saveStateToStorage();
            renderTimetableSlots();
            updateDashboardStats();
            
            // Unlock Synergy AI achievement
            unlockAchievement("badge-ai-user");

            showToast("AI Scheduling Complete! 🤖", `Successfully optimized and slotted ${scheduledCount} tasks into your week!`, "success");
            
            if (typeof confetti === "function") {
                confetti({ particleCount: 80, spread: 60, origin: { y: 0.8 } });
            }
        } else {
            showToast("AI Auto-Scheduler", "All pending tasks are already in your timetable, or schedule is completely full.", "info");
        }
    });

    renderTimetableSlots();
}

function renderTimetableSlots() {
    const slotsGrid = document.getElementById("timetable-slots-grid");
    if (!slotsGrid) return;

    // Time ranges: 08:00 to 20:00
    const times = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"];
    const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

    let html = "";

    times.forEach(time => {
        // Hour prefix
        const hourNum = parseInt(time.split(":")[0]);
        const ampm = hourNum >= 12 ? "PM" : "AM";
        const displayHour = hourNum > 12 ? hourNum - 12 : hourNum;
        const displayTime = `${displayHour}:00 ${ampm}`;

        html += `<div class="timetable-slot time-label">${displayTime}</div>`;

        days.forEach(day => {
            // Find if there is a slot starting at this day & time
            const slot = state.timetable.find(s => s.day === day && s.time === time);
            
            // Find if there is a slot covering this hour (duration > 1)
            const covers = state.timetable.find(s => {
                if (s.day !== day) return false;
                const sHour = parseInt(s.time.split(":")[0]);
                return hourNum > sHour && hourNum < (sHour + s.duration);
            });

            if (slot) {
                const sub = state.subjects.find(s => s.id === slot.subjectId);
                const subName = sub ? sub.name : "Curriculum Block";
                const subColor = sub ? sub.color : "#a8a8a8";
                
                // Get linked task title if AI slotted
                let blockTitle = subName;
                if (slot.taskId) {
                    const task = state.tasks.find(t => t.id === slot.taskId);
                    if (task) blockTitle = `${subName}: ${task.title}`;
                }

                const gridSpanStyle = slot.duration > 1 ? `style="grid-row: span ${slot.duration};"` : '';

                html += `
                    <div class="timetable-slot" data-slot-id="${slot.id}">
                        <div class="study-block" style="background-color: ${subColor};">
                            <div class="study-block-header">
                                <span>${blockTitle}</span>
                                <button class="study-block-btn-delete" data-slot-id="${slot.id}">&times;</button>
                            </div>
                            <div class="study-block-footer">
                                <span>${slot.time} (${slot.duration}h)</span>
                            </div>
                        </div>
                    </div>
                `;
            } else if (covers) {
                // Do not output a slot here, let grid layout span cover it
                // Note: Since grid layout columns are simple 8x13 divs, we must still render an empty placeholder OR manage absolute layout.
                // To keep grid simple, we will render an empty block but invisible. Actually, HTML table or simple grid mapping works better.
                // In CSS grid spanning can mess row alignment. So we render a placeholder block to avoid layout break.
                html += `<div class="timetable-slot covered-placeholder" style="opacity: 0.15; cursor: not-allowed; background: rgba(0,0,0,0.15);"></div>`;
            } else {
                html += `<div class="timetable-slot empty-timetable-cell" data-day="${day}" data-time="${time}"></div>`;
            }
        });
    });

    slotsGrid.innerHTML = html;

    // Delete slot logic
    slotsGrid.querySelectorAll(".study-block-btn-delete").forEach(btn => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const id = btn.getAttribute("data-slot-id");
            state.timetable = state.timetable.filter(s => s.id !== id);
            saveStateToStorage();
            renderTimetableSlots();
            updateDashboardStats();
            showToast("Slot Removed", "Study block removed from timetable.", "info");
        });
    });

    // Quick add slot on double clicking cell
    slotsGrid.querySelectorAll(".empty-timetable-cell").forEach(cell => {
        cell.addEventListener("dblclick", () => {
            if (state.subjects.length === 0) {
                showToast("No Subjects", "Please create a subject first.", "warning");
                return;
            }
            const day = cell.getAttribute("data-day");
            const time = cell.getAttribute("data-time");
            
            document.getElementById("slot-day").value = day;
            document.getElementById("slot-time").value = time;
            document.getElementById("schedule-modal").classList.remove("d-none");
        });
    });
}

// --- POMODORO TIMER MECHANICAL ENGINE ---
function initPomodoro() {
    const timerTime = document.getElementById("timer-display-main");
    const timerMini = document.getElementById("mini-timer-time");
    const labelMode = document.getElementById("timer-mode-label");
    const miniStatus = document.getElementById("mini-timer-status");
    const ring = document.getElementById("timer-progress-ring");

    const btnStart = document.getElementById("btn-timer-start");
    const btnPause = document.getElementById("btn-timer-pause");
    const btnReset = document.getElementById("btn-timer-reset");

    const miniStart = document.getElementById("mini-timer-start");
    const miniPause = document.getElementById("mini-timer-pause");
    const miniSkip = document.getElementById("mini-timer-skip");

    const ambientSelect = document.getElementById("select-ambient-sound");
    const ambientVol = document.getElementById("ambient-volume");
    const soundToggle = document.getElementById("btn-toggle-sound");

    // Initialize display values
    updateTimerInterface();

    // Mode toggles
    document.querySelectorAll(".timer-modes-bar .btn-mode").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".timer-modes-bar .btn-mode").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");

            const mode = btn.getAttribute("data-mode");
            switchMode(mode);
        });
    });

    // Master controls hook
    btnStart.addEventListener("click", startTimer);
    miniStart.addEventListener("click", startTimer);

    btnPause.addEventListener("click", pauseTimer);
    miniPause.addEventListener("click", pauseTimer);

    btnReset.addEventListener("click", resetTimer);
    
    miniSkip.addEventListener("click", () => {
        audioEngine.playAlarm();
        if (state.timer.currentMode === "pomodoro") {
            switchMode("short");
        } else {
            switchMode("pomodoro");
        }
    });

    // Apply Focus Settings Panel
    document.getElementById("btn-apply-timer-settings").addEventListener("click", () => {
        const pomo = parseInt(document.getElementById("setting-pomo").value);
        const short = parseInt(document.getElementById("setting-short").value);
        const long = parseInt(document.getElementById("setting-long").value);

        if (pomo > 0 && short > 0 && long > 0) {
            state.timer.pomo = pomo;
            state.timer.short = short;
            state.timer.long = long;
            
            saveStateToStorage();
            switchMode(state.timer.currentMode);
            showToast("Settings Updated", "Timer intervals saved.", "success");
        }
    });

    // Sound Synthesizer hooks
    ambientSelect.addEventListener("change", () => {
        const type = ambientSelect.value;
        const icon = document.getElementById("sound-indicator");

        if (type !== "none") {
            audioEngine.init();
            audioEngine.playAmbient(type);
            
            // Unmute if muted
            if (audioEngine.isMuted) {
                audioEngine.toggleMute();
            }
            icon.className = "fa-solid fa-volume-high";
            showToast("Atmosphere Playing", `Procedural audio generator: ${type} simulation running.`, "info");
        } else {
            audioEngine.stop();
            icon.className = "fa-solid fa-volume-xmark";
        }
    });

    soundToggle.addEventListener("click", () => {
        const isMuted = audioEngine.toggleMute();
        const icon = document.getElementById("sound-indicator");
        
        if (isMuted) {
            icon.className = "fa-solid fa-volume-xmark";
            showToast("Audio Muted", "Ambient sound turned off.", "info");
        } else {
            icon.className = "fa-solid fa-volume-high";
            showToast("Audio Unmuted", "Ambient volume restored.", "info");
            // If they click unmute but select "none", trigger lofi
            if (audioEngine.ambientType === "none") {
                ambientSelect.value = "lofi";
                audioEngine.playAmbient("lofi");
            }
        }
    });

    ambientVol.addEventListener("input", (e) => {
        audioEngine.setVolume(e.target.value);
    });
}

function startTimer() {
    if (state.timer.isRunning) return;
    
    // Unlock Audio Context on first interaction
    audioEngine.init();

    // If ambient sound selected but not playing, resume
    const selAmbient = document.getElementById("select-ambient-sound").value;
    if (selAmbient !== "none" && audioEngine.ambientType === "none") {
        audioEngine.playAmbient(selAmbient);
    }

    state.timer.isRunning = true;
    toggleTimerBtnVisibility(true);

    // Dynamic linked focus task tracking
    const taskSelect = document.getElementById("select-focus-task");
    state.timer.activeTaskId = taskSelect ? taskSelect.value : "";

    state.timer.intervalId = setInterval(() => {
        state.timer.timeRemaining--;

        if (state.timer.timeRemaining <= 0) {
            clearInterval(state.timer.intervalId);
            state.timer.isRunning = false;
            audioEngine.playAlarm();
            handleTimerComplete();
        }

        updateTimerInterface();
    }, 1000);

    showToast("Session Started ⏳", "Stay focused. You can do this!", "info");
}

function pauseTimer() {
    if (!state.timer.isRunning) return;
    
    clearInterval(state.timer.intervalId);
    state.timer.isRunning = false;
    toggleTimerBtnVisibility(false);
    showToast("Session Paused", "Timer paused. Take a breath.", "info");
}

function resetTimer() {
    clearInterval(state.timer.intervalId);
    state.timer.isRunning = false;
    toggleTimerBtnVisibility(false);
    
    // Reset durations
    switchMode(state.timer.currentMode);
}

function switchMode(mode) {
    clearInterval(state.timer.intervalId);
    state.timer.isRunning = false;
    state.timer.currentMode = mode;
    toggleTimerBtnVisibility(false);

    let displayLabel = "POMODORO FOCUS";
    if (mode === "pomodoro") {
        state.timer.timeRemaining = state.timer.pomo * 60;
    } else if (mode === "short") {
        state.timer.timeRemaining = state.timer.short * 60;
        displayLabel = "SHORT BREAK";
    } else if (mode === "long") {
        state.timer.timeRemaining = state.timer.long * 60;
        displayLabel = "LONG BREAK";
    }

    document.getElementById("timer-mode-label").innerText = displayLabel;
    
    // Update active visual button
    document.querySelectorAll(".timer-modes-bar .btn-mode").forEach(btn => {
        if (btn.getAttribute("data-mode") === mode) {
            btn.classList.add("active");
        } else {
            btn.classList.remove("active");
        }
    });

    updateTimerInterface();
}

function updateTimerInterface() {
    const mins = Math.floor(state.timer.timeRemaining / 60);
    const secs = state.timer.timeRemaining % 60;
    const padSecs = secs < 10 ? "0" + secs : secs;
    const padMins = mins < 10 ? "0" + mins : mins;

    const timeStr = `${padMins}:${padSecs}`;
    
    // Updates UI texts
    document.getElementById("timer-display-main").innerText = timeStr;
    document.getElementById("mini-timer-time").innerText = timeStr;
    document.title = `(${timeStr}) AI Study Planner`;

    // Sync Mini timer status
    const statusMap = {
        "pomodoro": "Focus Mode active",
        "short": "Taking a Short Break",
        "long": "Taking a Long Break"
    };
    document.getElementById("mini-timer-status").innerText = state.timer.isRunning ? statusMap[state.timer.currentMode] : "Ready to Focus";

    // Circular SVG Progress Ring updates
    const ring = document.getElementById("timer-progress-ring");
    if (ring) {
        let maxTime = state.timer.pomo * 60;
        if (state.timer.currentMode === "short") maxTime = state.timer.short * 60;
        if (state.timer.currentMode === "long") maxTime = state.timer.long * 60;

        const ratio = state.timer.timeRemaining / maxTime;
        const dashOffset = 565.48 * (1 - ratio);
        ring.style.strokeDashoffset = dashOffset;
    }
}

function toggleTimerBtnVisibility(running) {
    const play = document.getElementById("btn-timer-start");
    const pause = document.getElementById("btn-timer-pause");
    const mPlay = document.getElementById("mini-timer-start");
    const mPause = document.getElementById("mini-timer-pause");

    if (running) {
        play.classList.add("d-none");
        pause.classList.remove("d-none");
        mPlay.classList.add("d-none");
        mPause.classList.remove("d-none");
    } else {
        play.classList.remove("d-none");
        pause.classList.add("d-none");
        mPlay.classList.remove("d-none");
        mPause.classList.add("d-none");
    }
}

function handleTimerComplete() {
    const isPomo = state.timer.currentMode === "pomodoro";
    
    if (isPomo) {
        // Complete pomodoro session logged
        const focusDuration = state.timer.pomo;
        
        // Log history item
        const today = new Date().toISOString().split('T')[0];
        state.gamification.focusHistory.push({ date: today, duration: focusDuration });
        
        // Give XP reward
        showToast("Great Job! 🎉", `Focus interval completed! You've logged ${focusDuration} minutes of deep study.`, "success");
        addXP(25);

        // Check if task completed
        if (state.timer.activeTaskId) {
            const task = state.tasks.find(t => t.id === state.timer.activeTaskId);
            if (task) {
                task.completed = true;
                showToast("Task Finished! ✅", `"${task.title}" has been completed during focus!`, "success");
                addXP(20);
                renderTasks();
            }
        }

        // Check achievements thresholds
        unlockAchievement("badge-focused");

        // Transition mode to break
        switchMode("short");
    } else {
        // Break ended
        showToast("Break Ended! ☕", "Ready to jump back into another study block?", "success");
        addXP(5);
        switchMode("pomodoro");
    }

    saveStateToStorage();
    updateDashboardStats();
}

// --- AI STUDY COACH: NATURAL LANGUAGE & RULE BASE PROCESSOR ---
function initAICoach() {
    const btnSend = document.getElementById("btn-send-message");
    const inputMsg = document.getElementById("input-chat-message");
    const chatContainer = document.getElementById("chat-messages-container");
    const btnClearChat = document.getElementById("btn-clear-chat");
    const btnRefreshSugg = document.getElementById("btn-refresh-suggestions");

    // Populate historical messages
    renderChatMessages();

    // Send logic
    const handleSend = () => {
        const text = inputMsg.value.trim();
        if (!text) return;

        // Add user bubble
        state.chatHistory.push({ sender: "user", text, time: "Just now" });
        renderChatMessages();
        inputMsg.value = "";

        // Trigger loading indicator response
        setTimeout(() => {
            const botResponse = generateAIResponse(text);
            state.chatHistory.push({ sender: "bot", text: botResponse, time: "Just now" });
            renderChatMessages();
            saveStateToStorage();
            addXP(2); // Mini XP for interactive learning!
        }, 800);
    };

    btnSend.addEventListener("click", handleSend);
    inputMsg.addEventListener("keypress", (e) => {
        if (e.key === "Enter") handleSend();
    });

    btnClearChat.addEventListener("click", () => {
        if (confirm("Clear chatbot history?")) {
            state.chatHistory = [
                { sender: "bot", text: "History cleared. How can I help you optimize your study routine today?", time: "Just now" }
            ];
            saveStateToStorage();
            renderChatMessages();
        }
    });

    btnRefreshSugg.addEventListener("click", () => {
        updateAISuggestionsPanel();
        showToast("AI Recommendations Refreshed 🤖", "Analyzed scheduler variables for fresh study insights.", "success");
    });

    updateAISuggestionsPanel();
}

function renderChatMessages() {
    const container = document.getElementById("chat-messages-container");
    if (!container) return;

    container.innerHTML = state.chatHistory.map(msg => {
        const bubbleClass = msg.sender === "bot" ? "bot" : "user";
        // Parse basic markdown markers like **bold** and *italic*
        let parsedText = msg.text
            .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
            .replace(/\*(.*?)\*/g, "<em>$1</em>")
            .replace(/- (.*?)\n/g, "<li>$1</li>");
            
        return `
            <div class="chat-bubble ${bubbleClass}">
                <div class="bubble-text">${parsedText}</div>
                <span class="bubble-time">${msg.time}</span>
            </div>
        `;
    }).join("");

    container.scrollTop = 99999; // Scroll to bottom
}

// AI response matrix simulation
function generateAIResponse(userText) {
    const text = userText.toLowerCase();
    const pendingTasks = state.tasks.filter(t => !t.completed);
    const completedTasks = state.tasks.filter(t => t.completed);

    if (text.includes("schedule") || text.includes("timetable") || text.includes("organize")) {
        if (pendingTasks.length === 0) {
            return "You have completed all listed tasks in your Subject Planner! Amazing work. Add some upcoming tasks or subjects so I can help structure your timetable.";
        }
        
        return `Based on your pending tasks, here is a recommended strategy:
        
        - You have **${pendingTasks.filter(t=>t.difficulty==="hard").length} Hard** tasks pending. Study these during your high-energy windows (ideally mornings at 9:00 AM).
        - Use the **Pomodoro Auto-Scheduler** in the Smart Timetable tab. I can automatically arrange your high-priority items like *"${pendingTasks[0].title}"* into free slots.
        - Click the **"🤖 AI Auto-Schedule Tasks"** button in the Timetable tab to optimize instantly!`;
    }

    if (text.includes("study tip") || text.includes("technique") || text.includes("pomodoro") || text.includes("feynman")) {
        const tips = [
            "**The Feynman Technique**: Explain a complex concept in simple, child-like terms. This forces you to identify gaps in your understanding.",
            "**Active Recall**: Instead of highlighting notes, quiz yourself repeatedly. Try to retrieve information from memory without looking.",
            "**Spaced Repetition**: Review concepts at systematic intervals (e.g., Day 1, Day 3, Day 7) rather than cramming.",
            "**Pomodoro Focus (50m/10m)**: For high-cognitive subjects (like Math/Programming), study for 50 minutes, then take a 10-minute break. This prevents early mental fatigue."
        ];
        return "Here is a highly effective scientific study technique you can apply:\n\n" + tips[Math.floor(Math.random() * tips.length)];
    }

    if (text.includes("hard") || text.includes("struggle") || text.includes("difficulty")) {
        const hardTasks = pendingTasks.filter(t => t.difficulty === "hard");
        if (hardTasks.length > 0) {
            return `I see you are struggling with some high-difficulty items, especially: *"${hardTasks[0].title}"*. 
            
            Here's my AI prescription:
            1. **Chunking**: Break this task into 3 tiny sub-tasks of 15 minutes each.
            2. **Visual Focus**: Open the Pomodoro tab, link *"${hardTasks[0].title}"* and run a 25-minute sprint.
            3. **Reward**: Level up your profile! Completing hard tasks earns you high XP points.`;
        }
        return "Tackling difficult subjects requires cognitive spacing. I recommend placing your hardest tasks at the start of your day when focus capacity is highest, and scheduling short breaks in between.";
    }

    // Default Fallback matching
    return `I've analyzed your curriculum progress:
    - Current XP level: **Level ${state.gamification.level}** (${state.gamification.xp} XP).
    - Study Streak: **${state.gamification.streak} Days**.
    - Task Completion Rate: **${Math.round((completedTasks.length / (state.tasks.length || 1)) * 100)}%**.
    
    You can ask me to:
    * *"Suggest a study schedule"*
    * *"Give me study tips"*
    * *"Help me tackle hard subjects"*`;
}

// Side Widget Panel Suggestions
function updateAISuggestionsPanel() {
    const list = document.getElementById("ai-quick-suggestions");
    const coachList = document.getElementById("ai-coach-recommendations-list");
    if (!list) return;

    const pending = state.tasks.filter(t => !t.completed);
    const hard = pending.filter(t => t.difficulty === "hard");
    const highPriority = pending.filter(t => t.priority === "high");

    let suggestions = [];

    if (hard.length > 0) {
        suggestions.push({
            title: "Tackle Hard Tasks",
            desc: `You have ${hard.length} highly difficult tasks pending. Prioritize *"${hard[0].title}"* early in the day when focus index is highest.`,
            icon: "fa-brain"
        });
    }

    if (highPriority.length > 0) {
        suggestions.push({
            title: "Urgent Priority Focus",
            desc: `*"${highPriority[0].title}"* is marked High Priority. Link this task in the Pomodoro widget to knock it out first.`,
            icon: "fa-circle-exclamation"
        });
    }

    // Default suggestions
    suggestions.push({
        title: "Spacing Effect Tip",
        desc: "Schedule reviews for subjects 2 days after first learning them to shift details into long-term memory.",
        icon: "fa-rotate"
    });
    suggestions.push({
        title: "Productive Focus Interval",
        desc: "Lofi synth beats block external voice distractions. Activate the synthesizer inside Pomodoro.",
        icon: "fa-music"
    });

    // Render quick panel
    list.innerHTML = suggestions.slice(0, 2).map(s => `
        <div class="suggestion-item">
            <div class="suggest-icon"><i class="fa-solid ${s.icon}"></i></div>
            <div class="suggest-text">
                <h5>${s.title}</h5>
                <p>${s.desc}</p>
            </div>
        </div>
    `).join("");

    // Sync coach sidebar suggestions too
    if (coachList) {
        coachList.innerHTML = suggestions.map(s => `
            <div class="insight-bullet">
                <h4>${s.title}</h4>
                <p>${s.desc}</p>
            </div>
        `).join("");
    }
}

// --- ANALYTICS & REPORTS (CHART.JS INTEGRATION) ---
let myCharts = {};

function updateDashboardStats() {
    // Stat 1: Total Focus
    const totalFocusMin = state.gamification.focusHistory.reduce((acc, curr) => acc + curr.duration, 0);
    const totalFocusHrs = (totalFocusMin / 60).toFixed(1);
    document.getElementById("stat-total-focus").innerText = `${totalFocusHrs} hrs`;

    // Stat 2: Tasks Completion
    const doneCount = state.tasks.filter(t => t.completed).length;
    const totalCount = state.tasks.length;
    document.getElementById("stat-tasks-done").innerText = `${doneCount} / ${totalCount}`;

    // Stat 3: Productivity Score (tasks done % weighted with focus regularity)
    const completionRate = Math.round((doneCount / (totalCount || 1)) * 100);
    const regularScore = totalFocusMin > 0 ? 80 : 0;
    const productScore = Math.min(100, Math.round(completionRate * 0.7 + regularScore * 0.3));
    document.getElementById("stat-productivity").innerText = `${productScore}%`;
}

function renderCharts() {
    // Destroy previous chart instances to prevent overlap bugs
    Object.keys(myCharts).forEach(key => {
        if (myCharts[key]) myCharts[key].destroy();
    });

    const isDark = state.theme === "dark";
    const textThemeColor = isDark ? "#94a3b8" : "#4b5563";
    const gridThemeColor = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";

    // 1. Chart Subject Hours (Doughnut)
    const ctxSub = document.getElementById("chart-subject-hours");
    if (ctxSub) {
        // Calculate focus distribution based on tasks duration
        const subjectsData = state.subjects.map(sub => {
            const sumMinutes = state.tasks
                .filter(t => t.subjectId === sub.id)
                .reduce((acc, curr) => acc + (curr.completed ? curr.duration : 0), 0);
            return sumMinutes / 60; // return hours
        });

        const subjectNames = state.subjects.map(s => s.name);
        const subjectColors = state.subjects.map(s => s.color);

        myCharts.subHours = new Chart(ctxSub, {
            type: "doughnut",
            data: {
                labels: subjectNames.length > 0 ? subjectNames : ["No study logs"],
                datasets: [{
                    data: subjectsData.length > 0 && subjectsData.some(v => v > 0) ? subjectsData : [1],
                    backgroundColor: subjectColors.length > 0 ? subjectColors : ["#cbd5e1"],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: "bottom",
                        labels: { color: textThemeColor, font: { family: "Outfit" } }
                    }
                }
            }
        });
    }

    // 2. Daily Study Duration (Bar Chart)
    const ctxDaily = document.getElementById("chart-daily-duration");
    if (ctxDaily) {
        // Gather focus history from past 7 days
        const daysLabel = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
        const dailyData = [0, 0, 0, 0, 0, 0, 0];

        // Map past history to days (mock calendar mapping)
        state.gamification.focusHistory.forEach(h => {
            const dayNum = new Date(h.date).getDay(); // 0 is Sun, 1 is Mon
            const index = dayNum === 0 ? 6 : dayNum - 1; // Map to Mon-Sun
            dailyData[index] += h.duration;
        });

        myCharts.dailyPomo = new Chart(ctxDaily, {
            type: "bar",
            data: {
                labels: daysLabel,
                datasets: [{
                    label: "Focused Mins",
                    data: dailyData,
                    backgroundColor: "rgba(59, 130, 246, 0.6)",
                    borderColor: "#3b82f6",
                    borderWidth: 2,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: { grid: { display: false }, ticks: { color: textThemeColor } },
                    y: { 
                        grid: { color: gridThemeColor }, 
                        ticks: { color: textThemeColor },
                        suggestedMax: 60
                    }
                }
            }
        });
    }

    // 3. Weekly Task Completion trend (Line Chart)
    const ctxTrend = document.getElementById("chart-completion-trend");
    if (ctxTrend) {
        const mockWeeks = ["Week 25", "Week 26", "Week 27", "Week 28"];
        const completionRates = [45, 60, 50, 75]; // progress trend

        // Dynamically add current state values as latest
        const done = state.tasks.filter(t => t.completed).length;
        const total = state.tasks.length;
        const latestRate = Math.round((done / (total || 1)) * 100);
        
        mockWeeks.push("Current Week");
        completionRates.push(latestRate);

        myCharts.trend = new Chart(ctxTrend, {
            type: "line",
            data: {
                labels: mockWeeks,
                datasets: [{
                    label: "Completion Rate (%)",
                    data: completionRates,
                    borderColor: "#ec4899",
                    backgroundColor: "rgba(236, 72, 153, 0.1)",
                    borderWidth: 3,
                    fill: true,
                    tension: 0.3,
                    pointRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: textThemeColor } }
                },
                scales: {
                    x: { grid: { display: false }, ticks: { color: textThemeColor } },
                    y: { 
                        grid: { color: gridThemeColor }, 
                        ticks: { color: textThemeColor },
                        min: 0,
                        max: 100
                    }
                }
            }
        });
    }
}

// Weekly report download triggers printable styles
function initWeeklyReportDownloader() {
    const btn = document.getElementById("btn-export-report");
    if (!btn) return;
    
    btn.addEventListener("click", () => {
        window.print();
        addXP(10);
    });
}

// --- ACHIEVEMENTS / REWARDS CONTROLLER ---
function renderAchievements() {
    const doneCount = state.tasks.filter(t => t.completed).length;
    const focusMinutes = state.gamification.focusHistory.reduce((acc, curr) => acc + curr.duration, 0);

    // 1. Streak Master (Streak >= 5)
    if (state.gamification.streak >= 5) {
        unlockAchievement("badge-streak");
    }

    // 2. Focused (focus duration >= 100m)
    if (focusMinutes >= 100) {
        unlockAchievement("badge-focused");
    }

    // 3. Overachiever (tasks completed >= 10)
    if (doneCount >= 10) {
        unlockAchievement("badge-overachiever");
    }
}

function unlockAchievement(id) {
    const badge = document.getElementById(id);
    if (badge && badge.classList.contains("locked")) {
        badge.classList.remove("locked");
        badge.classList.add("unlocked");
        
        // Notify user
        const title = badge.querySelector("h4").innerText;
        showToast("Achievement Unlocked! 🏆", `Unlocked: "${title}"`, "success");
        addXP(50);
        
        if (typeof confetti === "function") {
            confetti({ particleCount: 50, spread: 40, colors: ["#f59e0b", "#ffffff"] });
        }
    }
}

// --- INITIAL BUILD TRIGGER ---
document.addEventListener("DOMContentLoaded", () => {
    // 1. Load active data
    loadStateFromStorage();

    // 2. Execute UI components binders
    checkStreak();
    initTabNavigation();
    initThemeEngine();
    initNotificationPermission();
    renderGamificationStats();
    
    initSubjectPlanner();
    initTimetable();
    initPomodoro();
    initAICoach();
    
    updateDashboardStats();
    initWeeklyReportDownloader();
    renderAchievements();

    // Injected study previews
    updateTodayPreviewList();

    // Refresh UI suggestions
    updateAISuggestionsPanel();
});

// Sync today's preview timetable widget
function updateTodayPreviewList() {
    const list = document.getElementById("today-preview-list");
    if (!list) return;

    // Get current day string
    const daysArr = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const todayStr = daysArr[new Date().getDay()];

    const todaysSlots = state.timetable.filter(s => s.day === todayStr);

    if (todaysSlots.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <p>No study slots scheduled for today (${todayStr.toUpperCase()}). Enjoy your rest!</p>
            </div>
        `;
        return;
    }

    // Sort by hours
    todaysSlots.sort((a,b) => a.time.localeCompare(b.time));

    list.innerHTML = todaysSlots.map(slot => {
        const sub = state.subjects.find(s => s.id === slot.subjectId);
        const subColor = sub ? sub.color : "#a8a8a8";
        const subName = sub ? sub.name : "Study Slot";

        let title = subName;
        if (slot.taskId) {
            const task = state.tasks.find(t => t.id === slot.taskId);
            if (task) title = `${subName}: ${task.title}`;
        }

        return `
            <div class="preview-slot-item">
                <div class="preview-slot-left">
                    <span class="preview-subject-dot" style="background-color: ${subColor};"></span>
                    <div>
                        <div class="preview-slot-title">${title}</div>
                        <div class="preview-slot-time">${slot.time}</div>
                    </div>
                </div>
                <div class="preview-slot-right">${slot.duration} Hour${slot.duration > 1 ? 's':''}</div>
            </div>
        `;
    }).join("");
}
