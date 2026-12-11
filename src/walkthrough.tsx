import { useEffect, useRef, useState } from 'react';

const steps = [
  {
    title: 'Explore the brain in 3D',
    text: 'Drag to rotate, pinch to zoom, and tap the brain to identify a region. Show inside reveals the annotated finding.',
  },
  {
    title: 'Follow a finding to the scan',
    text: 'Tap the yellow marker or choose Inspect annotated finding. Compare scan planes and try the precomputed research overlay. Consultation mode explains the finding in plain language.',
  },
  {
    title: 'Put the scan on a table',
    text: 'On compatible Android phones, choose View in AR and tap the placement ring. Tap the model to see three scan planes. The sample library also has a real head CT and a synthetic CT.',
  },
];

export function Walkthrough() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    try {
      if (localStorage.getItem('brain-viewer-intro') !== 'seen') dialog.current?.showModal();
    } catch {
      // The guide button still works if browser storage is unavailable.
    }
  }, []);

  function remember() {
    try { localStorage.setItem('brain-viewer-intro', 'seen'); } catch { /* Optional preference. */ }
  }

  function dismiss() {
    remember();
    dialog.current?.close();
  }

  return (
    <>
      <button className="secondary-button" onClick={() => {
        setStep(0);
        dialog.current?.showModal();
      }}>Quick guide</button>
      <dialog ref={dialog} className="guide" aria-labelledby="guide-title" onCancel={remember}>
        <div className="guide-top">
          <span>Quick guide · {step + 1} of {steps.length}</span>
          <button className="secondary-button" onClick={dismiss}>Skip guide</button>
        </div>
        <div className="guide-progress" aria-hidden="true">
          {steps.map(({ title }, index) => <span key={title} className={index <= step ? 'complete' : undefined} />)}
        </div>
        <h2 id="guide-title">{steps[step].title}</h2>
        <p>{steps[step].text}</p>
        <div className="guide-controls">
          {step > 0 && <button className="secondary-button" onClick={() => setStep(step - 1)}>Back</button>}
          <button onClick={() => {
            if (step === steps.length - 1) dismiss();
            else setStep(step + 1);
          }}>{step === steps.length - 1 ? 'Start exploring' : 'Next'}</button>
        </div>
      </dialog>
    </>
  );
}
