import { useState, useEffect } from "react";
import constants, {
  buildPresenceChecklist,
  METRIC_CONFIG,
} from "../constants.js";
import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min?url";
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
function App() {
  const [aiReady, SetAiReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [resumeText, setResumeText] = useState("");
  const [presenceChecklist, setPresenceChecklist] = useState([]);
  useEffect(() => {
    const interval = setInterval(() => {
      if (window.puter?.ai.chat) {
        SetAiReady(true);
        clearInterval(interval)
      }
    }, 300);
    return () => clearInterval(interval);

  }, []);

  const extractPDFText = async (file) => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const texts = await Promise.all(
      Array.from({ length: pdf.numPages },
        (_, i) => pdf.getPage(i + 1)
          .then(
            (page) =>
              page
                .getTextContent()
                .then((tc) => tc.items.map((i) => i.str).join(" "))
          ))
    );
    return texts.join("\n").trim();
  };
  const parseJSONResponse = (reply) => {
    try {
      
      let responseText = "";
      if (typeof reply === "string") {
        responseText = reply;
      } else if (reply?.message?.content) {
        responseText = reply.message.content;
      } else if (reply?.content) {
        responseText = reply.content;
      } else {
        responseText = JSON.stringify(reply);
      }

      responseText = responseText.replace(/```json\n?/g, "");
      responseText = responseText.replace(/```\n?/g, "");

    
      const match = responseText.match(/\{[\s\S]*\}/);
      if (!match) {
        console.error("No JSON found in:", responseText);
        throw new Error("No JSON structure found");
      }

      
      let jsonStr = match[0];
      jsonStr = jsonStr.replace(/,\s*}/g, "}");
      jsonStr = jsonStr.replace(/,\s*]/g, "]");

      const parsed = JSON.parse(jsonStr);

      
      return {
        overallScore: parsed.overallScore || 5,
        strengths: parsed.strengths || ["Good structure", "Clear formatting"],
        improvements: parsed.improvements || ["Add quantifiable achievements"],
        summary: parsed.summary || "Resume analysis completed",
        performanceMetrics: parsed.performanceMetrics || {
          clarity: 5,
          impact: 5,
          keywords: 5,
          formatting: 6
        },
        actionItems: parsed.actionItems || ["Optimize keywords", "Add metrics"],
        proTips: parsed.proTips || ["Use action verbs", "Be concise"],
        keywords: parsed.keywords || ["leadership", "management", "strategy"]
      };
    } catch (err) {
      console.error("Parse error:", err);
      console.error("Raw response:", reply);

   
      return {
        overallScore: 6,
        strengths: ["Resume uploaded successfully", "Ready for review"],
        improvements: ["AI parsing encountered an issue", "Please try again"],
        summary: "Your resume was uploaded but the AI analysis had a formatting issue. Please try re-uploading.",
        performanceMetrics: { clarity: 6, impact: 6, keywords: 5, formatting: 7 },
        actionItems: ["Review resume formatting", "Ensure consistent structure"],
        proTips: ["Consider using standard resume sections", "Add quantifiable achievements"],
        keywords: ["professional", "experienced", "skilled"]
      };
    }
  };

  const analyzeResume = async (text) => {
   
    const truncatedText = text.length > 10000 ? text.substring(0, 10000) : text;

    const prompt = constants.ANALYZE_RESUME_PROMPT.replace("{{DOCUMENT_TEXT}}", truncatedText);

    const response = await window.puter.ai.chat(
      [
        {
          role: "system",
          content: "You are an expert resume reviewer. Respond with ONLY valid JSON. No markdown, no backticks, no extra text. Use this exact format: {\"overallScore\": 7, \"strengths\": [\"string\"], \"improvements\": [\"string\"], \"summary\": \"string\", \"performanceMetrics\": {\"clarity\": 7, \"impact\": 7, \"keywords\": 7, \"formatting\": 7}, \"actionItems\": [\"string\"], \"proTips\": [\"string\"], \"keywords\": [\"string\"]}"
        },
        { role: "user", content: prompt },
      ],
      {
        model: "openai/gpt-4o-mini",  
      }
    );

    const result = parseJSONResponse(response);
    return result;
  };
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || file.type !== "application/pdf") {
      return alert("Please upload a PDF file only");
    }
    setUploadedFile(file);
    setIsLoading(true);
    setAnalysis(null);
    setResumeText("");
    setPresenceChecklist([]);
    try {
      const text = await extractPDFText(file);
      setResumeText(text);
      setPresenceChecklist(buildPresenceChecklist(text));
      setAnalysis(await analyzeResume(text));
    } catch (err) {
      alert(`Error: ${err.message}`);
      reset();
    } finally {
      setIsLoading(false);
    }
  };
  const reset = () => {
    setUploadedFile(null);
    setAnalysis(null);
    setResumeText("");
    setPresenceChecklist([]);
  };
  return (
    <div className="min-h-screen bg-main-gradient p-4 sm:p-6 lg:p-8 flex items-center justify-center">
      <div className="max-w-5xl mx-auto w-full">
        <div className="text-center mb-6">
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-light bg-gradient-to-r from-cyan-300 via-teal-200 to-sky-300 bg-clip-text text-transparent mb-2">TalentScan AI</h1>
          <p className="text-slate-300 text-sm sm:text-base">Upload your PDF resume and get instant AI feedback</p>
        </div>
        {!uploadedFile && (
          <div className="upload-area">
            <div className="upload-zone">
              <div className="text-4xl sm:text-5xl lg:text-6xl mb-4">📄</div>
              <h3 className="text-xl sm:text-2xl text-slate-200 mb-2">Upload Your Resume</h3>
              <p className="text-slate-400 mb-4 sm:mb-6 text-sm sm:text-base">PDF files only ●  Get instant analysis</p>
              <input type="file" accept=".pdf"
                onChange={handleFileUpload}
                disabled={!aiReady}
                className="hidden"
                id="file-upload" />
              <label htmlFor="file-upload" className={`inline-block btn-primary ${!aiReady ? "opacity-50 cursor-not-allowed" : ""}`}>Choose PDF File</label>
            </div>
          </div>
        )}
        {isLoading && (<div className="p-6 sm:p-8 max-w-md mx-auto">
          <div className="text-center">
            <div className="loading-spinner"></div>
            <h3 className="text-lg sm:text-xl text-slate-200 mb-2">Analyzing Your Resume</h3>
            <p className="text-slate-400 text-sm sm:text-base">Please wait till AI reviews your Resume...</p>
          </div>
        </div>)}
        {analysis && uploadedFile && (
          <div className="space-y-6 p-4 sm:px-8 lg:px-16">
            <div className="file-info-card">
              <div className="flex flex-col sm:flex-row justify-between items start sm:items-center gap-4">
                <div className="flex items-center gap-4">
                  <div className="icon-conatiner-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border-blue-500/30">
                    <span className="text-3xl">📄</span>
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-green-500 mb-1">Analysis complete</h3>
                    <p className="text-slate-300 text-sm break-all">{uploadedFile.name}</p>
                  </div>
                </div>
                <div className="flex-gap-3">
                  <button onClick={reset} className="btn-secondary">🔄New Analysis</button>
                </div>
              </div>
            </div>
            <div className="score-card">
              <div className="text-center mb-6">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <span className="text-2xl">🏆</span>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white">Overall Score</h2>
                </div>
                <div className="relative"><p className="text-6xl sm:text-8xl ont-extrabold text-cyan-400 drop-show-lg ">{analysis.overallScore || "7"}</p></div>
                <div className={`inline-flex items-center gap-2 mt-3 px-4 py-2 rounded full ${parseInt(analysis.overallScore) >= 8 ? "score-status-excellent" :
                    parseInt(analysis.overallScore) >= 6 ? "score-status-good" : "score-status-improvement"

                  }`}>
                  <span className="text-lg">
                    {parseInt(analysis.overallScore) >= 8
                      ? "🌟"
                      : parseInt(analysis.overallScore) >= 6
                        ? "⭐" : "📈"}
                  </span>
                  <span className="font-semibold text-lg">
                    {parseInt(analysis.overallScore) >= 8 ? "Excellent" :
                      parseInt(analysis.overallScore) >= 6 ? "good" : "Needs improvement"}
                  </span>
                </div>
              </div>
              <div className="Progress-bar">
                <div className={`h-full rounded-full transation-all duration 1000 ease-out shadow-sm ${parseInt(analysis.overallScore) >= 8 ? "Progress Excellent" :
                  parseInt(analysis.overallScore) >= 6 ? "Progress good" : "Progress improvement"}`}
                  style={{ width: `${(parseInt(analysis.overallScore) / 10) * 100}%` }}></div>

              </div>
              <p className="text-slate-400 text-sm mt-3 text-center font-medium">Score based on content quality, formatting and keyword usage </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="feature-card-green group">
                <div className="bg-green-500/20 icon container-lg mx-auto mb-3 group-hover:bg-green-400/30 transition_colors">
                  <span className="text-green-300 text-xl">✓</span>
                </div>
                <h4 className="text-green-300 text-sm font-semibold uppercase tracking-wide mb-3">Top Strengths</h4>
                <div className="space-y-2 text-left">
                  {analysis.strengths.slice(0, 3).map((strength, index) => (
                    <div key={index} className="list-item-green"><span className="text-green-400 text-sm mt-0.5">●</span>
                      <span className="text-slate-400 font-medium text-sm leading-relaxed">{strength}</span></div>
                  ))}</div>
              </div>
              <div className="feature-card-orange group">
                <div className="bg-orange-500/20 icon container-lg mx-auto mb-3 group-hover:bg-orange-400/30 transition_colors">
                  <span className="text-green-300 text-xl">⚡</span>
                </div>
                <h4 className="text-orange-300 text-sm font-semibold uppercase tracking-wide mb-3">Main Improvements</h4>
                <div className="space-y-2 text-left">
                  {analysis.improvements.slice(0, 3).map((improvement, index) => (
                    <div key={index} className="list-item-orange"><span className="text-orange-400 text-sm mt-0.5">●</span>
                      <span className="text-slate-400 font-medium text-sm leading-relaxed">{improvement}</span></div>
                  ))}</div>
              </div>
            </div>
            <div className="section-card group">
              <div className="flex-items center gap-3 mb-4">
                <div className="icon-container bg-purple-500/20"><span className="text-purple-300 text-lg">📋</span></div>
                <h4 className="text-xl font-bold text-white">Executive Summary</h4>
              </div>
              <div className="summary-box">
                <p className="text-slate-200 text-sm sm:text-base leading-relaxed">{analysis.summary}</p>
              </div>
            </div>
            <div className="section-card group">
              <div className="flex items-center gap-3 mb-6">
                <div className="icon-container bg-cyan-500/20 "><span className="text-cyan-300 text-lg">📊</span></div>
                <h4 className="text-xl font-bold text-white">Performance Metrics</h4>
              </div>
              <div className="space-y-4">{METRIC_CONFIG.map((cfg, i) => {
                const value = analysis.performanceMetrices?.[cfg.key] ?? cfg.defaultValue;
                return (<div key={i} className="group/item"><div className="flex items-center justify-between mb-2"><div
                  className="flex item-center gap-2"><span className="text-lg">{cfg.icon}</span>
                  <p className="text-slate-200 font-medium">{cfg.label}</p></div>
                  <span className="text-slate-300 font-bold">{value}/10</span>
                </div>
                  <div className="Progress-bar-small"><div className={`h-full bg-gradient-to-r ${cfg.colorClass} rounded full all duration-1000
                  ease out group-hover/item:shadow-lg ${cfg.shadowClass}`} style={{ width: `${(value / 10) * 100}%` }}></div></div>
                </div>);
              })}</div>
            </div>
            <div className="section-card group">
              <div className="flex item-center gap-3 mb-6">
                <div className="icon-container bg-rose-500/20"><span className="text-lg text-rose-300">🔍</span></div>
                <h2 className="text-xl font-bold text-rose-400">Resume Insights</h2>
              </div>
              <div className="flex flex-col gap-4"><div className="info-box-cyan group/item"><div className="flex items-center gap-3 mb-4">
                <span className="text-lg text-cyan-400">🎯</span>
                <h3 className="text-cyan-300 font-semibold">Action Items</h3>
              </div>
                <div className="space-y-2">{(analysis.actionItems || ["Optimize keyword placement for better ATS scoring",
                  "Enhance content with qunatifiable achievements", "Consider industry-specific terminology",
                ]).map((item, index) => (
                  <div className="list-item-cyan" key={index}><span text-cyan-400>● </span><span>{item}</span></div>
                )
                )}</div>
              </div>
                <div className="info-box-emerald group/item "><div className="flex items-center gap-3 mb-2"><span className="text-lg">💡</span>
                  <h3 className="text-emerald-300 font-semibold">Pro Tips</h3></div>
                  <div className="space-y-2">{(analysis.proTips || [
                    "Use action words to start bullet points",
                    "Keep description concise and impactful",
                    "Tailored Keyword to specific job descriptions",
                  ]).map((tip, index) => (
                    <div key={index} className="list-item-emerald">
                      <span className="text-emerald-400">●</span>
                      <span>{tip}</span>
                    </div>
                  ))
                  }</div>
                </div>
              </div>
            </div>
            <div className="section-card group">
              <div className="flex item-center gap-3 mb-6">
                <div className="item-container bg-violet-500/20"><span className="text-lg">🤖</span></div>
                <h2 className="text-violet-400 font-bold text-xl">ATS Optimization</h2>
              </div>
              <div className="info-box-violet mb-4">
                <div className="flex items-start gap-3 mb-3">
                  <div><h3 className="text-violet-300 font-semibold mb-2">What is ATS?</h3>
                    <p className="text-slate-200 text-sm leading-relxed">
                      <strong className="text-violet-300">Application Tracking System (ATS)</strong>{" "}
                      are software tools used by 75%+ of employers to automatically screen resumes before human review.
                      These system scans for keywords, proper formatting and relevant qualification to rank candidates.
                      If your resumes isn't ATS-friendly, it may never reach human recruiter.
                    </p>
                  </div></div>
              </div>
              <div className="info-box-violet">
                <div className="flex item-center gap-3 mb-3">
                  <span className="text-violet-400 text-lg">🤖</span>
                  <h3 className="text-lg font-semibold text-violet-300  ">ATS Compatability Checklist</h3>
                </div>
                <div className="space-y-2">{(presenceChecklist || []).map((item, index) => (
                  <div key={index} className="flex items-start gap-2 text-slate-200">
                    <span className={`${item.present ?
                      "text-emerald-400" : "text-red-400"
                      }`}>{item.present ? "✅" : "❌"}</span><span>{item.label}</span>
                  </div>
                ))
                }</div>
              </div>
            </div>
            <div className="section-card group"><div className="flex item-center gap-3 mb-6">
              <div className="item-container bg-blue-500/20"><span className="text-lg">🔑</span></div>
              <h2 className="text-blue-400 font-bold text-xl">Recommended Keywords</h2>
            </div>
              <div className="flex flex-wrap gap-3 mb-4">{analysis.keywords.map((k, i) =>
                (<span key={i} className="keyword-tag group/item">{k}</span>))}</div>
              <div className="info-box-blue">
                <p className="text-slate-300 text-sm leading-relaxed flex items-start gap-2">
                  <span className="text-lg mt-0.5">💡</span>
                  Consider incorporating theses keywords naturally into your resume to improve ATS Compatability and
                  increase your chances of getting noticed by recruiters
                </p>
              </div>
            </div>
          </div>

        )}
      </div>
    </div>
  );
}

export default App;
