const ELEVEN_API_KEY = "e7c8b5451b126e3caef6cc3eee72e717c35c6734189055157c38334ad96db23a";
const VOICE_ID = "AIO29qP2mp6mI4qZl0J5";
const url = "https://itp-ima-replicate-proxy.web.app/api/create_n_get";

let isBotSpeaking = false;
let finalScore = null; 
let finalComment = "";  // AI 最终评价
let fanImg;
let systemPrompt;
let conversationHistory = [];
let currentDialogue = "Hi Jaton! It's so nice to meet you! Do you remember me?";

let stage = 1;      
let subRound = 0;   
let isWaiting = false;
let isFinished = false;

let myInput, myButton, confirmButton;

let endingFailMusic, endingSuccessMusic;
let endingMusicPlayed = false; 
let introMusic;

// 页面控制
let screen = 0; // 0: cover, 1: intro1, 2: intro2, 3: 游戏, 3.5: 签名页, 4: check score, 5: 结局
let coverImg, introImg1, introImg2, endingFailImg, endingSuccessImg, checkImg, signImg;

// 音乐
let music1, music2, music3;
let currentMusic = null;

// 签名
let signatureGraphics;
let isSigning = false;
let endingSpeechPlayed = false;

// ⭐ 设计基准
const designWidth = 1512;
const designHeight = 982;

function preload() {
  systemPrompt = loadStrings("prompt.txt");
  fanImg = loadImage("interface.png"); 
  
  coverImg = loadImage("intro.png");
  introImg1 = loadImage("intro2.png");
  introImg2 = loadImage("intro3.png");
  endingFailImg = loadImage("fail.png");
  endingSuccessImg = loadImage("love.png");
  checkImg = loadImage("check.png");
  signImg = loadImage("sign.png");

  introMusic = loadSound("intro.mp3");
  music1 = loadSound("topic1.mp3");
  music2 = loadSound("topic2.mp3");
  music3 = loadSound("topic3.mp3");

  endingFailMusic = loadSound("badending.mp3");
  endingSuccessMusic = loadSound("happyending.mp3");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  userStartAudio();

  signatureGraphics = createGraphics(windowWidth, windowHeight);
  signatureGraphics.clear();

  conversationHistory = [{ role: "system", content: systemPrompt.join(" ") }];

  // 创建输入框/按钮
  myInput = createInput("");
  myInput.attribute('placeholder', ' type your words here...');
  myButton = createButton("SEND");
  confirmButton = createButton("CONFIRM");
  confirmButton.hide();

  resizeUI(); // 初始化缩放

  myButton.mousePressed(chat);
  confirmButton.mousePressed(confirmSignature);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  signatureGraphics.resizeCanvas(windowWidth, windowHeight);
  resizeUI();
}

// ===== UI 缩放函数 =====
function resizeUI() {
  let scaleX = windowWidth / designWidth;
  let scaleY = windowHeight / designHeight;

  // 输入框
  myInput.position(32 * scaleX, 882 * scaleY); // 原 windowWidth - 1480 = 32
  myInput.size(1200 * scaleX, 50 * scaleY);
  myInput.style("font-size", `${24 * scaleY}px`);

  // 发送按钮
  myButton.position(1275 * scaleX, 882 * scaleY);
  myButton.size(190 * scaleX, 50 * scaleY);
  myButton.style("font-size", `${24 * scaleY}px`);

  // 确认按钮
  confirmButton.position((designWidth/2) * scaleX, (designHeight - 80) * scaleY);
  confirmButton.size(200 * scaleX, 50 * scaleY);
  confirmButton.style("font-size", `${20 * scaleY}px`);
}

// ⭐ 通用绘图函数：宽度全屏，高度按比例
function drawImageFullWidth(img) {
  let imgRatio = img.height / img.width;
  let imgHeight = width * imgRatio;
  let yPos = (height - imgHeight) / 2;
  image(img, 0, yPos, width, imgHeight);
}

function draw() {
  background(20);
  let scaleX = windowWidth / designWidth;
  let scaleY = windowHeight / designHeight;

  if (screen === 0) { drawImageFullWidth(coverImg); myInput.hide(); myButton.hide(); return; }
  if (screen === 1) { drawImageFullWidth(introImg1); return; }
  if (screen === 2) { drawImageFullWidth(introImg2); return; }

  if (screen === 3) {
    drawImageFullWidth(fanImg);
    myInput.show(); myButton.show();

    fill("#A92411");
    textSize(30 * scaleY);
    textAlign(LEFT, TOP);
    textWrap(WORD);
    text(currentDialogue, 70 * scaleX, 700 * scaleY, (1400) * scaleX, 200 * scaleY);
    return;
  }

  if (screen === 3.5) {
    drawImageFullWidth(signImg);
    image(signatureGraphics, 0, 0);
    myInput.hide(); myButton.hide(); confirmButton.show();
    return;
  }

  if (screen === 4) { drawImageFullWidth(checkImg); myInput.hide(); myButton.hide(); return; }

  if (screen === 5) {
    let imgToShow = (finalScore <= 6) ? endingFailImg : endingSuccessImg;
    drawImageFullWidth(imgToShow);

    fill("#FD7C30");
    textSize(40 * scaleY);
    textStyle(BOLD);
    text(`You got: ${finalScore}/10`, 70 * scaleX, 760 * scaleY);

    fill("#A92411");
    textSize(30 * scaleY);
    textAlign(LEFT, TOP);
    textWrap(WORD);
    text(finalComment, 70 * scaleX, 820 * scaleY, 1400 * scaleX, 200 * scaleY);

    if (!endingMusicPlayed) {
      if (finalScore <= 6 && endingFailMusic.isLoaded()) endingFailMusic.play();
      else if (finalScore > 6 && endingSuccessMusic.isLoaded()) endingSuccessMusic.play();
      endingMusicPlayed = true;
    }

    if (!endingSpeechPlayed && finalComment !== "") {
      generateSpeech(finalComment); endingSpeechPlayed = true;
    }
    return;
  }
}

function playIntroMusic() {
  if (getAudioContext().state !== 'running') getAudioContext().resume();
  if (introMusic && !introMusic.isPlaying()) { introMusic.loop(); introMusic.setVolume(0.4); }
}

function keyPressed() { if (keyCode === ENTER) chat(); }

function mouseDragged() {
  if (screen === 3.5) {
    isSigning = true;
    signatureGraphics.stroke(225);
    signatureGraphics.strokeWeight(4);
    signatureGraphics.line(pmouseX, pmouseY, mouseX, mouseY);
  }
}

function confirmSignature() {
  if (screen === 3.5 && isSigning) {
    saveCanvas('fanpage_screenshot', 'png');
    screen = 4;
    confirmButton.hide();
  }
}

function mousePressed() {
  if (screen < 3) { 
    if (screen === 0) playIntroMusic();
    if (screen === 2 && introMusic.isPlaying()) introMusic.stop();
    screen++; return; 
  }
  if (screen === 3 && isFinished) { screen = 3.5; return; }
  if (screen === 4) { screen = 5; return; }
  startInitialMusic();
}

function touchStarted() {
  if (screen < 3) { screen++; return false; }
  if (screen === 3 && isFinished) { screen = 3.5; return false; }
  if (screen === 3.5 && isSigning) { save(signatureGraphics, 'my_signature.png'); screen = 4; return false; }
  if (screen === 4) { screen = 5; return false; }
  startInitialMusic(); return false;
}

// 音乐控制
function playTopicMusic(s) {
  if (getAudioContext().state !== 'running') getAudioContext().resume();
  if (currentMusic && currentMusic.isPlaying()) currentMusic.stop();
  if (s === 1) currentMusic = music1;
  else if (s === 2) currentMusic = music2;
  else if (s === 3) currentMusic = music3;

  if (currentMusic && currentMusic.isLoaded()) { currentMusic.loop(); currentMusic.setVolume(0.3); }
}

function startInitialMusic() {
  if (stage === 1 && (!currentMusic || !currentMusic.isPlaying())) {
    userStartAudio();
    if (getAudioContext().state !== 'running') getAudioContext().resume();
    playTopicMusic(1);
  }
}

// Chat 与评分
function chat() {
  userStartAudio();
  if (stage === 1 && subRound === 0 && (!currentMusic || !currentMusic.isPlaying())) playTopicMusic(1);
  const inputValue = myInput.value();
  if (!inputValue || isWaiting || isFinished) return;

  isWaiting = true;
  currentDialogue = "...";
  
  let stageName = (stage === 1) ? "Recognition" : (stage === 2 ? "Romantic" : "Scandal");
  let isLastRound = (stage === 3 && subRound === 2);
  let finalInstruction = isLastRound ? " [FINAL ROUND: Just say goodbye, do NOT grade the user.]" : "";
  let apiInput = `[${stageName} Rd ${subRound+1}] ${inputValue}${finalInstruction}`;
  conversationHistory.push({ role: "user", content: apiInput });

  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "openai/gpt-4o-mini",
      input: { messages: conversationHistory, temperature: 0.8, max_tokens: 80 }
    })
  })
  .then(res => res.json())
  .then(res => {
    if (res.output) {
      let reply = res.output.join("");
      conversationHistory.push({ role: "system", content: reply });
      currentDialogue = reply;

      if (isLastRound) {
        generateSpeech(reply, () => setTimeout(() => { screen = 3.5; }, 1000));
      } else { generateSpeech(reply); }

      if (!isLastRound) {
        let match = reply.match(/(\d{1,2})(\/10| out of 10| score| grade|:)/i);
        if (match) finalScore = parseInt(match[1]);
      }

      subRound++;
      if (subRound >= 3) { subRound = 0; stage++; if (stage <= 3) playTopicMusic(stage); }
      if (stage > 3) { isFinished = true; if (currentMusic) currentMusic.stop(); generateFinalScoreEvaluation(); }
    }
    isWaiting = false;
    myInput.value("");
  })
  .catch(err => { console.error(err); isWaiting = false; });
}

function generateFinalScoreEvaluation() {
  const finalPrompt = `
Based on all previous conversation between you and the user, you have to give him a score and leave your comment to him.:
- Give a score 0-10 considering user's inputs and your reactions
- Give a 2-3 sentence on what you want to say to Jaton about your fan-sign experience and your emotional respond 
Respond in JSON: {"score": NUMBER, "comment": "TEXT"}
`;

  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "openai/gpt-4o-mini",
      input: { messages: [...conversationHistory, { role: "user", content: finalPrompt }], temperature: 0.8, max_tokens: 150 }
    })
  })
  .then(res => res.json())
  .then(res => {
    if (res.output && res.output.length > 0) {
      try {
        const jsonStr = res.output.join("").replace(/\n/g,"");
        const result = JSON.parse(jsonStr);
        finalScore = result.score;
        finalComment = result.comment;
      } catch(e) {
        console.error("JSON parse error:", e);
        finalScore = 0;
        finalComment = "Could not generate evaluation.";
      }
    }
  })
  .catch(err => { console.error(err); finalScore = 0; finalComment = "Evaluation error."; });
}

function generateSpeech(text, callback) {
  fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "xi-api-key": ELEVEN_API_KEY },
    body: JSON.stringify({ text, model_id: "eleven_monolingual_v1", voice_settings: { stability:0.4, similarity_boost:0.8 } })
  })
  .then(res => res.blob())
  .then(blob => { 
    let audio = new Audio(URL.createObjectURL(blob));
    audio.play();
    audio.onended = () => { if (callback) callback(); };
  })
  .catch(err => console.error("Speech Error:", err));
}
