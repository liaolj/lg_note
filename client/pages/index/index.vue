<template>
  <view class="page">
    <view class="header">
      <text class="title">灵感捕捉</text>
      <text class="subtitle">随时记录你的文字或语音灵感</text>
    </view>

    <view class="card input-card">
      <textarea
        class="text-input"
        v-model="textInput"
        placeholder="输入你的灵感笔记..."
        auto-height
        :maxlength="-1"
      />
      <view class="actions">
        <button class="primary" :loading="submittingText" @tap="submitTextNote">保存文字灵感</button>
      </view>
    </view>

    <view class="card voice-card">
      <view class="voice-status">
        <text class="status-text">{{ recording ? '录音中...' : '点击按钮开始语音记录' }}</text>
        <text v-if="statusMessage" class="status-hint">{{ statusMessage }}</text>
      </view>
      <view class="voice-actions">
        <button class="voice-btn" type="default" @tap="toggleRecording">
          {{ recording ? '结束录音' : '开始录音' }}
        </button>
      </view>
    </view>

    <view class="card list-card">
      <view class="list-header">已保存的灵感</view>
      <view v-if="notes.length === 0" class="empty-hint">暂无笔记，开始记录吧！</view>
      <view v-for="note in notes" :key="note.id" class="note-item">
        <view class="note-meta">{{ formatDate(note.updatedAt) }}</view>
        <view class="note-body" v-if="note.type === 'text'">
          <text class="note-text">{{ note.content }}</text>
        </view>
        <view class="note-body" v-else>
          <audio class="audio-player" :src="resolveUrl(note.audioUrl)" controls></audio>
          <view v-if="note.transcript" class="transcript">{{ note.transcript }}</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
export default {
  data() {
    const serverHost = 'http://localhost:3000';
    return {
      serverUrl: serverHost,
      websocketUrl: serverHost.replace('http', 'ws') + '/ws',
      notes: [],
      textInput: '',
      submittingText: false,
      recording: false,
      recorder: null,
      socketTask: null,
      statusMessage: '',
    };
  },
  onLoad() {
    this.initRecorder();
    this.fetchNotes();
    this.initSocket();
  },
  onUnload() {
    this.closeSocket();
  },
  methods: {
    fetchNotes() {
      uni.request({
        url: `${this.serverUrl}/notes`,
        method: 'GET',
        success: (res) => {
          if (Array.isArray(res.data)) {
            this.notes = res.data;
          }
        },
        fail: () => {
          uni.showToast({ title: '获取笔记失败', icon: 'none' });
        },
      });
    },
    submitTextNote() {
      const content = this.textInput.trim();
      if (!content) {
        uni.showToast({ title: '请输入内容', icon: 'none' });
        return;
      }
      this.submittingText = true;
      uni.request({
        url: `${this.serverUrl}/notes`,
        method: 'POST',
        data: { type: 'text', content },
        success: () => {
          this.textInput = '';
          uni.showToast({ title: '已保存', icon: 'success' });
        },
        fail: () => {
          uni.showToast({ title: '保存失败', icon: 'none' });
        },
        complete: () => {
          this.submittingText = false;
        },
      });
    },
    initRecorder() {
      try {
        const recorder = uni.getRecorderManager();
        recorder.onStart(() => {
          this.recording = true;
          this.statusMessage = '录音中...';
        });
        recorder.onStop((res) => {
          this.recording = false;
          this.statusMessage = '正在上传语音';
          if (res && res.tempFilePath) {
            this.uploadAudio(res.tempFilePath);
          } else {
            this.statusMessage = '录音文件无效';
          }
        });
        recorder.onError((err) => {
          console.error('Recorder error', err);
          this.recording = false;
          this.statusMessage = '录音失败，请重试';
          uni.showToast({ title: '录音失败', icon: 'none' });
        });
        this.recorder = recorder;
      } catch (error) {
        console.error('Recorder unavailable', error);
        this.statusMessage = '当前平台不支持录音';
      }
    },
    toggleRecording() {
      if (!this.recorder) {
        uni.showToast({ title: '无法使用录音', icon: 'none' });
        return;
      }
      if (this.recording) {
        this.recorder.stop();
      } else {
        this.statusMessage = '';
        this.recorder.start({
          duration: 60000,
          format: 'mp3',
          sampleRate: 16000,
          numberOfChannels: 1,
        });
      }
    },
    uploadAudio(filePath) {
      uni.uploadFile({
        url: `${this.serverUrl}/notes`,
        filePath,
        name: 'audio',
        formData: { type: 'audio' },
        success: () => {
          this.statusMessage = '语音已保存';
          uni.showToast({ title: '语音已保存', icon: 'success' });
        },
        fail: (err) => {
          console.error('Upload failed', err);
          this.statusMessage = '语音上传失败';
          uni.showToast({ title: '语音上传失败', icon: 'none' });
        },
        complete: () => {
          setTimeout(() => {
            this.statusMessage = '';
          }, 1500);
        },
      });
    },
    initSocket() {
      try {
        const socketTask = uni.connectSocket({ url: this.websocketUrl });
        this.socketTask = socketTask;
        socketTask.onOpen(() => {
          console.log('WebSocket connected');
        });
        socketTask.onMessage((res) => {
          this.handleSocketMessage(res.data);
        });
        socketTask.onError((err) => {
          console.error('WebSocket error', err);
        });
        socketTask.onClose(() => {
          this.socketTask = null;
          console.log('WebSocket closed');
        });
      } catch (error) {
        console.error('Failed to init socket', error);
      }
    },
    closeSocket() {
      if (this.socketTask) {
        this.socketTask.close({ code: 1000, reason: 'page unload' });
        this.socketTask = null;
      }
    },
    handleSocketMessage(data) {
      try {
        const message = typeof data === 'string' ? JSON.parse(data) : data;
        if (message.type === 'notes' && Array.isArray(message.payload)) {
          this.notes = message.payload;
        }
      } catch (error) {
        console.error('Invalid socket message', error, data);
      }
    },
    formatDate(value) {
      if (!value) {
        return '';
      }
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return value;
      }
      return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date
        .getDate()
        .toString()
        .padStart(2, '0')} ${date.getHours().toString().padStart(2, '0')}:${date
        .getMinutes()
        .toString()
        .padStart(2, '0')}`;
    },
    resolveUrl(path) {
      if (!path) {
        return '';
      }
      if (/^https?:/.test(path)) {
        return path;
      }
      return `${this.serverUrl.replace(/\/$/, '')}${path}`;
    },
  },
};
</script>

<style lang="scss">
.page {
  padding: 24rpx;
  box-sizing: border-box;
}

.header {
  margin-bottom: 24rpx;

  .title {
    display: block;
    font-size: 44rpx;
    font-weight: 600;
    color: #1f2d3d;
  }

  .subtitle {
    display: block;
    margin-top: 8rpx;
    font-size: 26rpx;
    color: #8a97a6;
  }
}

.card {
  margin-bottom: 24rpx;
  padding: 28rpx;
  border-radius: 20rpx;
  background-color: #ffffff;
  box-shadow: 0 10rpx 30rpx rgba(0, 0, 0, 0.05);
}

.text-input {
  width: 100%;
  min-height: 160rpx;
  padding: 16rpx;
  border-radius: 12rpx;
  border: 1rpx solid #e1e5eb;
  background-color: #f9fbff;
  box-sizing: border-box;
}

.actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 16rpx;
}

.primary {
  background-color: #3478f6;
  color: #ffffff;
}

.voice-status {
  display: flex;
  flex-direction: column;
  row-gap: 8rpx;

  .status-text {
    font-size: 28rpx;
  }

  .status-hint {
    font-size: 24rpx;
    color: #8a97a6;
  }
}

.voice-actions {
  margin-top: 20rpx;
  display: flex;
  justify-content: center;
}

.voice-btn {
  width: 300rpx;
  height: 80rpx;
  line-height: 80rpx;
  border-radius: 40rpx;
  background-color: #ffffff;
  border: 2rpx solid #3478f6;
  color: #3478f6;
}

.list-header {
  font-size: 32rpx;
  font-weight: 500;
  margin-bottom: 16rpx;
}

.empty-hint {
  text-align: center;
  padding: 40rpx 0;
  color: #8a97a6;
}

.note-item {
  padding: 20rpx;
  border-radius: 16rpx;
  border: 1rpx solid #edf1f7;
  margin-bottom: 16rpx;
  background: linear-gradient(145deg, #ffffff 0%, #f8fbff 100%);
}

.note-meta {
  font-size: 24rpx;
  color: #8a97a6;
  margin-bottom: 12rpx;
}

.note-text {
  font-size: 30rpx;
  color: #1f2d3d;
  line-height: 1.6;
}

.audio-player {
  width: 100%;
  margin-bottom: 12rpx;
}

.transcript {
  font-size: 26rpx;
  color: #4a5565;
}
</style>
