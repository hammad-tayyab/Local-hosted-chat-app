const THINKING_OPEN = '<think>';
const THINKING_CLOSE = '</think>';

export class ThinkingParser {
  constructor() {
    this.buffer = '';
    this.thinking = '';
    this.content = '';
    this.inThinking = false;
    this.done = false;
  }

  feed(chunk) {
    this.buffer += chunk;
    this._process();
  }

  _process() {
    while (this.buffer.length > 0 && !this.done) {
      if (this.inThinking) {
        const closeIdx = this.buffer.indexOf(THINKING_CLOSE);
        if (closeIdx === -1) {
          const safeLen = Math.max(0, this.buffer.length - THINKING_CLOSE.length + 1);
          if (safeLen > 0) {
            this.thinking += this.buffer.slice(0, safeLen);
            this.buffer = this.buffer.slice(safeLen);
          } else {
            break;
          }
        } else {
          this.thinking += this.buffer.slice(0, closeIdx);
          this.buffer = this.buffer.slice(closeIdx + THINKING_CLOSE.length);
          this.inThinking = false;
        }
      } else {
        const openIdx = this.buffer.indexOf(THINKING_OPEN);
        if (openIdx === -1) {
          const safeLen = Math.max(0, this.buffer.length - THINKING_OPEN.length + 1);
          if (safeLen > 0) {
            this.content += this.buffer.slice(0, safeLen);
            this.buffer = this.buffer.slice(safeLen);
          } else {
            break;
          }
        } else {
          this.content += this.buffer.slice(0, openIdx);
          this.buffer = this.buffer.slice(openIdx + THINKING_OPEN.length);
          this.inThinking = true;
        }
      }
    }
  }

  finish() {
    if (this.inThinking) {
      this.thinking += this.buffer;
    } else {
      this.content += this.buffer;
    }
    this.buffer = '';
    this.done = true;
    return {
      content: this.content.trim(),
      thinking: this.thinking.trim() || null,
    };
  }

  getPartial() {
    return {
      content: this.content,
      thinking: this.thinking.trim() || null,
    };
  }

  reset() {
    this.buffer = '';
    this.thinking = '';
    this.content = '';
    this.inThinking = false;
    this.done = false;
  }
}

