// ===== 1. SETTINGS =====
const TOTAL_QUESTIONS = 10;
const TIME_PER_QUESTION = 30; // seconds
const MAX_NUMBER = { easy: 10, medium: 50, hard: 100 };
const SYMBOLS = { addition: "+", subtraction: "−", multiplication: "×", division: "÷" };

// ===== 2. GAME STATE (values that change while playing) =====
let selectedOperation = null;
let selectedDifficulty = "easy";
let questions = [];
let currentIndex = 0;
let score = 0;
let timeLeft = TIME_PER_QUESTION;
let timerId = null;          // setInterval id for the countdown
let resultsTimeoutId = null; // setTimeout id for the automatic results screen
let hasAnswered = false;     // true once the current question is finished
let soundOn = true;
let audioContext = null;

// ===== 3. PAGE ELEMENTS =====
const $ = (id) => document.getElementById(id);
const homeScreen = $("home-screen");
const gameScreen = $("game-screen");
const resultsScreen = $("results-screen");
const homeMessage = $("home-message");
const questionCount = $("question-count");
const scoreText = $("score");
const timerText = $("timer");
const progressBar = $("progress-bar");
const questionText = $("question");
const answerInput = $("answer-input");
const checkBtn = $("check-btn");
const nextBtn = $("next-btn");
const feedback = $("feedback");
const soundBtn = $("sound-btn");

// ===== 4. QUESTION GENERATION =====

// Returns a random whole number from min to max (both included)
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Builds ONE question for the chosen operation, using numbers up to "max"
function createQuestion(operation, max) {
  let a, b, answer;

  if (operation === "addition") {
    a = randomInt(1, max);
    b = randomInt(1, max);
    answer = a + b;
  } else if (operation === "subtraction") {
    a = randomInt(1, max);
    b = randomInt(1, a); // b is never bigger than a, so the answer is never negative
    answer = a - b;
  } else if (operation === "multiplication") {
    a = randomInt(1, max);
    b = randomInt(1, max);
    answer = a * b;
  } else {
    // Division: pick the divisor and the answer first, then multiply.
    // This guarantees a whole-number answer and a divisor that is never 0.
    b = randomInt(1, max);
    answer = randomInt(1, Math.floor(max / b));
    a = b * answer;
  }

  return { text: a + " " + SYMBOLS[operation] + " " + b + " = ?", answer: answer };
}

// Makes exactly 10 different questions
function generateQuestions(operation, difficulty) {
  const list = [];
  const usedTexts = []; // remembers questions we already made
  let attempts = 0;

  while (list.length < TOTAL_QUESTIONS && attempts < 5000) {
    attempts++;
    const question = createQuestion(operation, MAX_NUMBER[difficulty]);
    if (!usedTexts.includes(question.text)) {
      usedTexts.push(question.text);
      list.push(question);
    }
  }
  return list;
}

// ===== 5. SCREEN HELPERS =====
function showScreen(screen) {
  homeScreen.classList.add("hidden");
  gameScreen.classList.add("hidden");
  resultsScreen.classList.add("hidden");
  screen.classList.remove("hidden");
}

// Stops the countdown and the automatic results timer
function clearTimers() {
  clearInterval(timerId);
  clearTimeout(resultsTimeoutId);
  timerId = null;
  resultsTimeoutId = null;
}

// ===== 6. HOME SCREEN =====
function selectOperation(button) {
  document.querySelectorAll(".op").forEach((b) => b.classList.remove("selected"));
  button.classList.add("selected");
  selectedOperation = button.dataset.operation;
  homeMessage.textContent = "";
}

function selectDifficulty(button) {
  document.querySelectorAll(".level").forEach((b) => b.classList.remove("selected"));
  button.classList.add("selected");
  selectedDifficulty = button.dataset.difficulty;
}

function startGame() {
  if (selectedOperation === null) {
    homeMessage.textContent = "Please choose an operation first! 👆";
    return;
  }
  setupAudio(); // sounds can only start after a click
  clearTimers();
  questions = generateQuestions(selectedOperation, selectedDifficulty);
  currentIndex = 0;
  score = 0;
  showScreen(gameScreen);
  showQuestion();
}

// ===== 7. GAME SCREEN =====
function showQuestion() {
  const question = questions[currentIndex];
  hasAnswered = false;

  questionCount.textContent = "⭐ Question " + (currentIndex + 1) + " of " + TOTAL_QUESTIONS;
  scoreText.textContent = "Score: " + score;
  progressBar.style.width = (currentIndex / TOTAL_QUESTIONS) * 100 + "%";
  questionText.textContent = question.text;
  // Restart the pop-in animation for each new question
  questionText.style.animation = "none";
  void questionText.offsetWidth;
  questionText.style.animation = "";

  answerInput.value = "";
  answerInput.disabled = false;
  checkBtn.disabled = false;
  nextBtn.classList.add("hidden");
  feedback.className = "feedback";
  feedback.textContent = "";
  answerInput.focus();

  startTimer();
}

function startTimer() {
  clearInterval(timerId); // always clear the old timer first
  timeLeft = TIME_PER_QUESTION;
  updateTimerDisplay();
  timerId = setInterval(function () {
    timeLeft--;
    updateTimerDisplay();
    if (timeLeft <= 0) {
      handleTimeUp();
    }
  }, 1000);
}

function updateTimerDisplay() {
  timerText.textContent = "⏰ " + timeLeft;
  timerText.classList.toggle("warning", timeLeft <= 15 && timeLeft > 7);
  timerText.classList.toggle("danger", timeLeft <= 7);
}

function checkAnswer() {
  if (hasAnswered) return; // each question can only be answered once
  if (answerInput.value === "") {
    feedback.className = "feedback wrong";
    feedback.textContent = "Type a number first! ✏️";
    return;
  }

  const playerAnswer = Number(answerInput.value);
  const correctAnswer = questions[currentIndex].answer;

  if (playerAnswer === correctAnswer) {
    score++;
    scoreText.textContent = "Score: " + score;
    showFeedback(true, "😊", "Great job! That's correct!");
    playSound("correct");
    launchConfetti(60);
  } else {
    showFeedback(false, "😢", "Oops! Try your best next time! The answer was " + correctAnswer + ".");
    playSound("wrong");
  }
  finishQuestion();
}

function handleTimeUp() {
  if (hasAnswered) return;
  const correctAnswer = questions[currentIndex].answer;
  showFeedback(false, "⏰", "Time's up! Keep going, you can do it! The answer was " + correctAnswer + ".");
  playSound("wrong");
  finishQuestion();
}

function showFeedback(isCorrect, face, message) {
  feedback.className = "feedback " + (isCorrect ? "correct" : "wrong");
  feedback.innerHTML = '<span class="face">' + face + "</span>" + message;
}

// Locks the question and shows the Next button (or moves to results after Q10)
function finishQuestion() {
  hasAnswered = true;
  clearInterval(timerId);
  timerText.classList.remove("warning", "danger");
  answerInput.disabled = true;
  checkBtn.disabled = true;
  progressBar.style.width = ((currentIndex + 1) / TOTAL_QUESTIONS) * 100 + "%";

  if (currentIndex === TOTAL_QUESTIONS - 1) {
    resultsTimeoutId = setTimeout(showResults, 2200); // automatic results screen
  } else {
    nextBtn.classList.remove("hidden");
  }
}

function nextQuestion() {
  if (!hasAnswered) return; // no skipping without answering
  currentIndex++;
  showQuestion();
}

// ===== 8. RESULTS SCREEN =====
function showResults() {
  clearTimers();
  const percent = Math.round((score / TOTAL_QUESTIONS) * 100);
  const wrong = TOTAL_QUESTIONS - score;

  let message;
  if (score >= 9) message = "Excellent! You're a Math Superstar! 🏆";
  else if (score >= 7) message = "Great Job! Keep Shining! 🌟";
  else if (score >= 5) message = "Good Effort! You're Improving! 💪";
  else message = "Keep Practicing! You Can Do It! ❤️";

  // 5 stars: every 2 points earns one star
  const filledStars = Math.round(score / 2);
  let starsHtml = "";
  for (let i = 1; i <= 5; i++) {
    starsHtml += '<span class="' + (i <= filledStars ? "" : "empty") + '">⭐</span>';
  }

  $("stars").innerHTML = starsHtml;
  $("final-score").textContent = score + " / " + TOTAL_QUESTIONS;
  $("final-message").textContent = message;
  $("percent").textContent = percent + "%";
  $("correct-count").textContent = score;
  $("wrong-count").textContent = wrong;

  showScreen(resultsScreen);
  playSound("finish");
  launchConfetti(120);
}

function goHome() {
  clearTimers();
  showScreen(homeScreen);
}

// ===== 9. SOUND (made with the browser's Web Audio API, no files needed) =====
function setupAudio() {
  if (!audioContext) {
    const AudioClass = window.AudioContext || window.webkitAudioContext;
    if (AudioClass) audioContext = new AudioClass();
  }
  if (audioContext && audioContext.state === "suspended") audioContext.resume();
}

// Plays one short note
function playNote(frequency, startTime, duration, type) {
  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  volume.gain.setValueAtTime(0.2, startTime);
  volume.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  oscillator.connect(volume);
  volume.connect(audioContext.destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration);
}

function playSound(name) {
  if (!soundOn || !audioContext) return;
  const now = audioContext.currentTime;
  if (name === "correct") {
    [523, 659, 784].forEach((f, i) => playNote(f, now + i * 0.1, 0.25, "sine"));
  } else if (name === "wrong") {
    [330, 262].forEach((f, i) => playNote(f, now + i * 0.2, 0.35, "sawtooth"));
  } else {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => playNote(f, now + i * 0.15, 0.3, "triangle"));
  }
}

function toggleSound() {
  soundOn = !soundOn;
  soundBtn.textContent = soundOn ? "🔊" : "🔇";
  if (soundOn) setupAudio();
}

// ===== 10. CONFETTI =====
function launchConfetti(amount) {
  const layer = $("confetti-layer");
  const colors = ["#8B5CF6", "#38BDF8", "#FACC15", "#34D399", "#FB7185"];
  for (let i = 0; i < amount; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti-piece";
    piece.style.left = Math.random() * 100 + "%";
    piece.style.background = colors[randomInt(0, colors.length - 1)];
    piece.style.animationDuration = 2 + Math.random() * 2 + "s";
    piece.style.animationDelay = Math.random() * 0.5 + "s";
    layer.appendChild(piece);
    setTimeout(() => piece.remove(), 4500); // clean up so the page stays light
  }
}

// ===== 11. EVENT LISTENERS =====
document.querySelectorAll(".op").forEach((b) => b.addEventListener("click", () => selectOperation(b)));
document.querySelectorAll(".level").forEach((b) => b.addEventListener("click", () => selectDifficulty(b)));
$("start-btn").addEventListener("click", startGame);
checkBtn.addEventListener("click", checkAnswer);
nextBtn.addEventListener("click", nextQuestion);
$("play-again-btn").addEventListener("click", startGame); // same settings, fresh game
$("home-btn").addEventListener("click", goHome);
soundBtn.addEventListener("click", toggleSound);
answerInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") checkAnswer(); // Enter key = Check Answer
});
