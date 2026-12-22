import ChatComposer from '../components/dashboard/ChatComposer';
import ChatThread from '../components/dashboard/ChatThread';
import DashboardContextStrip from '../components/dashboard/DashboardContextStrip';
import { useDashboard } from '../hooks/useDashboard';

export default function Dashboard() {
  const { meta, copy, csv, threadState, composer, handleScheduleFollowUp } = useDashboard();

  return (
    <div className="mx-auto flex h-[calc(100vh-7rem)] max-w-4xl flex-col">
      <DashboardContextStrip
        historyTotal={meta.historyTotal}
        calendarStatus={meta.calendarStatus}
        backendReachable={meta.backendReachable}
        hasThread={threadState.thread.length > 0}
        onNewChat={threadState.clearThread}
      />
      <ChatThread
        thread={threadState.thread}
        threadEndRef={threadState.threadEndRef}
        copiedKey={copy.copiedKey}
        isSubmitting={threadState.isSubmitting}
        onSelectPreset={composer.applyStarterPrompt}
        onUploadCsv={csv.openFilePicker}
        onCopy={(text, key, label) => void copy.handleCopy(text, key, label)}
        onRetryEmail={(entry) =>
          void threadState.submitEmailGeneration(entry.payload, entry.promptText)
        }
        onSchedule={handleScheduleFollowUp}
      />
      <ChatComposer
        fileInputRef={csv.fileInputRef}
        isDraggingCsv={csv.isDraggingCsv}
        csvFile={csv.csvFile}
        csvValidation={csv.csvValidation}
        activePanel={composer.activePanel}
        promptInput={composer.promptInput}
        prospect={composer.prospect}
        sender={composer.sender}
        senderComplete={composer.senderComplete}
        prospectCount={composer.prospectCount}
        tone={composer.tone}
        isSubmitting={threadState.isSubmitting}
        onDragOver={csv.handleDragOver}
        onDragLeave={csv.handleDragLeave}
        onDrop={csv.handleDrop}
        onFileChange={csv.handleFileChange}
        onOpenFilePicker={csv.openFilePicker}
        onRemoveCsv={csv.clearCsvAttachment}
        onPromptChange={composer.setPromptInput}
        onPromptKeyDown={composer.handlePromptKeyDown}
        onProspectChange={composer.updateProspectField}
        onSenderChange={composer.updateSenderField}
        onClosePanel={() => composer.setActivePanel('none')}
        onTogglePanel={composer.togglePanel}
        onToneChange={composer.setTone}
        onSubmit={(e) => void composer.handleSubmit(e)}
      />
    </div>
  );
}
