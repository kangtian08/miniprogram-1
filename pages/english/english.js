const FIXED_TOTAL = 10;

function getApiBase() {
  const app = getApp();
  return (app.globalData && app.globalData.apiBase) || "http://192.168.8.101:3001";
}

function request(path, method = "GET", data = {}, token = "") {
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${getApiBase()}${path}`,
      method,
      data,
      timeout: 10000,
      header: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
          return;
        }
        reject(new Error(`HTTP_${res.statusCode}`));
      },
      fail: (err) => {
        reject(new Error(err?.errMsg || "NETWORK_FAIL"));
      }
    });
  });
}

Page({
  data: {
    loading: false,
    token: "",
    sessionId: "",
    currentQuestion: null,
    answer: "",
    submittedCount: 0,
    theta: 0,
    selectionReason: "",
    status: "请先登录并开始测评",
    done: false,
    report: null,
    knowledgeScores: [],
    reportView: null,
    hasTeacherComment: false,
    hasNextActions: false,
    hasDiagnostics: false
  },

  buildKnowledgeScores(report) {
    const base = {
      "词汇基础": 78,
      "语法时态": 72,
      "语篇理解": 70,
      "阅读推断": 64,
      "主旨归纳": 66,
      "写作连贯性": 62
    };
    const weaknesses = (report && report.weaknesses) || [];
    weaknesses.forEach((item) => {
      const current = base[item] == null ? 65 : base[item];
      base[item] = Math.max(45, current - 15);
    });
    return Object.keys(base).map((name) => ({ name, value: base[name] }));
  },

  drawRadar(scores) {
    if (!scores || !scores.length) return;
    const list = scores.slice(0, 6);
    const ctx = wx.createCanvasContext("radarCanvas", this);
    const cx = 150;
    const cy = 150;
    const r = 100;
    const ring = [0.35, 0.65, 1];
    ctx.clearRect(0, 0, 300, 300);

    ring.forEach((ratio) => {
      ctx.beginPath();
      for (let i = 0; i < list.length; i += 1) {
        const angle = (Math.PI * 2 * i) / list.length - Math.PI / 2;
        const x = cx + Math.cos(angle) * r * ratio;
        const y = cy + Math.sin(angle) * r * ratio;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.setStrokeStyle("#dbeafe");
      ctx.stroke();
    });

    // 绘制射线
    for (let i = 0; i < list.length; i += 1) {
      const angle = (Math.PI * 2 * i) / list.length - Math.PI / 2;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.setStrokeStyle("#cbd5e1");
      ctx.stroke();
    }

    // 绘制数据区域
    ctx.beginPath();
    for (let i = 0; i < list.length; i += 1) {
      const angle = (Math.PI * 2 * i) / list.length - Math.PI / 2;
      const pointR = (r * list[i].value) / 100;
      const x = cx + Math.cos(angle) * pointR;
      const y = cy + Math.sin(angle) * pointR;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.setFillStyle("rgba(37,99,235,0.25)");
    ctx.setStrokeStyle("#2563eb");
    ctx.fill();
    ctx.stroke();
    
    // 绘制维度标签
    ctx.setFillStyle("#1e293b");
    ctx.setFontSize(11);
    for (let i = 0; i < list.length; i += 1) {
      const angle = (Math.PI * 2 * i) / list.length - Math.PI / 2;
      // 标签放在雷达图外围
      const labelR = r + 18;
      let x = cx + Math.cos(angle) * labelR;
      let y = cy + Math.sin(angle) * labelR;
      // 文字居中对齐
      ctx.setTextAlign("center");
      ctx.setTextBaseline("middle");
      ctx.fillText(list[i].name, x, y);
    }
    ctx.draw();
  },

  async onLogin() {
    this.setData({ loading: true });
    try {
      this.setData({ status: "登录中..." });
      const res = await request("/api/v1/auth/login", "POST", {
        account: "student_001",
        password: "demo-pass"
      });
      this.setData({ token: res.access_token || "", status: "登录成功，可开始测评" });
    } catch (err) {
      this.setData({ status: `登录失败：${err.message}` });
      wx.showToast({ title: "登录失败，请检查API地址", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },

  async onStart() {
    const { token } = this.data;
    if (!token) {
      wx.showToast({ title: "请先登录", icon: "none" });
      return;
    }
    this.setData({ loading: true, report: null });
    try {
      this.setData({ status: "正在生成试卷..." });
      const paper = await request(
        "/api/v1/assessments/diagnostic/generate",
        "POST",
        { subject_code: "english", grade: "G8", target_exam: "中考英语", duration_minutes: 35 },
        token
      );
      this.setData({ status: "正在创建测评会话..." });
      const session = await request(
        "/api/v1/sessions",
        "POST",
        { user_id: "u_001", subject_code: "english", paper_id: paper.paper_id },
        token
      );
      this.setData({ status: "正在加载第一题..." });
      const next = await request(`/api/v1/sessions/${session.session_id}/adaptive/next`, "POST", {}, token);
      this.setData({
        sessionId: session.session_id,
        currentQuestion: next.next_question || null,
        answer: "",
        submittedCount: 0,
        theta: next.theta || 0,
        selectionReason: next.selection_reason || "",
        done: false,
        knowledgeScores: [],
        reportView: null,
        hasTeacherComment: false,
        hasNextActions: false,
        hasDiagnostics: false,
        status: "测评开始，请作答"
      });
    } catch (err) {
      this.setData({ status: `启动失败：${err.message}` });
      wx.showToast({ title: "启动失败，请检查网络/域名", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },

  onAnswerInput(e) {
    this.setData({ answer: e.detail.value });
  },

  onPickOption(e) {
    this.setData({ answer: e.currentTarget.dataset.value });
  },

  async onSubmitCurrent() {
    const { token, sessionId, currentQuestion, answer, done } = this.data;
    if (done || !currentQuestion) return;
    if (!answer.trim()) {
      wx.showToast({ title: "请先作答", icon: "none" });
      return;
    }
    this.setData({ loading: true });
    try {
      const next = await request(
        `/api/v1/sessions/${sessionId}/adaptive/next`,
        "POST",
        { question_id: currentQuestion.id, answer: answer.trim() },
        token
      );
      const nextCount = this.data.submittedCount + 1;
      if (next.done || !next.next_question || nextCount >= FIXED_TOTAL) {
        this.setData({
          submittedCount: Math.min(FIXED_TOTAL, nextCount),
          theta: next.theta || this.data.theta,
          selectionReason: next.selection_reason || "",
          done: true,
          status: "已完成 10 题，请交卷"
        });
        return;
      }
      this.setData({
        submittedCount: nextCount,
        theta: next.theta || this.data.theta,
        selectionReason: next.selection_reason || "",
        currentQuestion: next.next_question,
        answer: "",
        status: "已下发下一题"
      });
    } catch (err) {
      this.setData({ status: `提交失败：${err.message}` });
      wx.showToast({ title: "提交失败", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },

  async onSubmitPaper() {
    const { token, sessionId } = this.data;
    if (!sessionId) return;
    this.setData({ loading: true });
    try {
      await request(`/api/v1/sessions/${sessionId}/submit`, "POST", {}, token);
      const reportRes = await request(`/api/v1/sessions/${sessionId}/report`, "GET", {}, token);
      const report = reportRes.report || null;
      const reportView = report
        ? {
            teacher_comment: report.teacher_comment || "",
            next_actions: Array.isArray(report.next_actions) ? report.next_actions : [],
            answered_count: report.diagnostics?.answered_count ?? "-",
            accuracy_text:
              typeof report.diagnostics?.accuracy === "number"
                ? `${Math.round(report.diagnostics.accuracy * 1000) / 10}%`
                : "-",
            theta_text:
              typeof report.diagnostics?.theta === "number"
                ? `${Math.round(report.diagnostics.theta * 100) / 100}`
                : "-"
          }
        : null;
      // 优先使用后端返回的真实数据，否则降级到本地生成
      const realKnowledgeScores = report?.knowledge_scores?.map(k => ({
        name: k.name,
        value: k.accuracy || k.score || 50
      })) || this.buildKnowledgeScores(report || {});
      
      this.setData({
        report,
        reportView,
        hasTeacherComment: Boolean(reportView && reportView.teacher_comment),
        hasNextActions: Boolean(reportView && reportView.next_actions && reportView.next_actions.length > 0),
        hasDiagnostics: Boolean(reportView),
        knowledgeScores: realKnowledgeScores,
        status: "已交卷，报告已生成"
      });
      if (realKnowledgeScores.length > 0) {
        this.drawRadar(realKnowledgeScores);
      }
      if (report) {
        wx.setStorageSync("english_last_report", {
          overall_score: report.overall_score,
          weaknesses: (report.weaknesses || []).join("、")
        });
      }
    } catch (err) {
      this.setData({ status: `交卷失败：${err.message}` });
      wx.showToast({ title: "交卷失败", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  }
});
