/* ==================== AUDIO, TTS & RECORDING ==================== */
let activeRecording = false;
let mediaRecorder = null;
let recordedAudioBlob = null;
let recordedAudioUrl = null;

// Text To Speech (TTS) chuẩn giọng
function speakText(text, lang = "zh", forceVoice = null) {
  if (!("speechSynthesis" in window)) {
    showToast("Trình duyệt không hỗ trợ phát âm tự động (TTS).");
    return;
  }
  window.speechSynthesis.cancel();
  if (!text) return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = parseFloat(appState.settings.ttsRate) || 1.0;

  let targetLang = "zh-CN";
  if (lang === "en") {
    targetLang = (forceVoice || appState.settings.enVoice) === "uk" ? "en-GB" : "en-US";
  }

  utterance.lang = targetLang;

  const voices = window.speechSynthesis.getVoices();
  const matchedVoice = voices.find(v => v.lang.replace("_", "-") === targetLang);
  if (matchedVoice) utterance.voice = matchedVoice;

  window.speechSynthesis.speak(utterance);
}

function speakSlowly(text, lang) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.65;
  u.lang = lang === "zh" ? "zh-CN" : (appState.settings.enVoice === "uk" ? "en-GB" : "en-US");
  window.speechSynthesis.speak(u);
}

// Tải sẵn danh sách giọng đọc của trình duyệt
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

// Quản lý thu âm giọng nói (MediaRecorder)
function toggleAudioRecording(targetWord, lang) {
  const btn = document.getElementById("recBtn");
  const fb = document.getElementById("recordingFeedback");
  const playerCont = document.getElementById("audioPlayerContainer");

  if (!activeRecording) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("Trình duyệt chưa cấp quyền hoặc không hỗ trợ Microphone.");
      return;
    }

    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      const chunks = [];
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = e => chunks.push(e.data);

      mediaRecorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        recordedAudioBlob = new Blob(chunks, { type: "audio/webm" });
        if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
        recordedAudioUrl = URL.createObjectURL(recordedAudioBlob);

        const player = document.getElementById("userAudioPlayer");
        if (player) {
          player.src = recordedAudioUrl;
          playerCont.style.display = "block";
        }

        // Kích hoạt nhận diện giọng nói đối chiếu (STT)
        runSpeechRecognition(targetWord, lang);
      };

      mediaRecorder.start();
      activeRecording = true;
      btn.textContent = "⏹ Dừng ghi âm";
      btn.className = "btn btn-danger";
      fb.innerHTML = '<span style="color: var(--danger); font-weight: 700;">🔴 Đang ghi âm... Hãy phát âm to rõ ràng!</span>';
    }).catch(err => {
      console.error(err);
      showToast("Chưa được cấp quyền Microphone. Hãy bật trong cài đặt trình duyệt!");
    });
  } else {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
    activeRecording = false;
    btn.textContent = "⏺ Bắt đầu ghi âm";
    btn.className = "btn btn-primary";
    fb.textContent = "Đang xử lý âm thanh đối chiếu...";
  }
}

// Nhận diện giọng nói STT (Speech-to-Text)
function runSpeechRecognition(targetWord, lang) {
  const fb = document.getElementById("recordingFeedback");
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SR) {
    fb.innerHTML = `Đã thu âm xong. Bạn có thể bấm thanh phát âm bên dưới để nghe lại đối chiếu với giọng đọc mẫu.`;
    return;
  }

  try {
    const recognizer = new SR();
    recognizer.lang = lang === "zh" ? "zh-CN" : "en-US";
    recognizer.interimResults = false;
    recognizer.maxAlternatives = 1;

    recognizer.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      const cleanTarget = normalizeStr(targetWord);
      const cleanRecognized = normalizeStr(transcript);
      const isMatch = cleanRecognized.includes(cleanTarget) || cleanTarget.includes(cleanRecognized);

      fb.innerHTML = `
        <div style="margin-top: 8px;">
          <b>Máy nhận diện được:</b> “${escapeHtml(transcript)}” 
          ${isMatch ? '<span style="color: var(--success); font-weight: 800;">✓ Rất chuẩn xác!</span>' : '<span style="color: var(--warning); font-weight: 700;">(Âm chưa thật khớp, hãy nghe mẫu và thử lại nhé)</span>'}
          <div style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Đây là kết quả nhận dạng văn bản (STT), hãy nghe lại để cảm nhận ngữ điệu.</div>
        </div>
      `;
    };

    recognizer.onerror = () => {
      fb.innerHTML = `Đã lưu bản thu âm. Bạn hãy phát lại để so sánh với âm mẫu.`;
    };

    recognizer.start();
  } catch (e) {
    fb.innerHTML = `Đã lưu bản thu âm. Bấm Play bên dưới để nghe lại giọng mình nhé!`;
  }
}