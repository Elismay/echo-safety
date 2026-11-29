export const downloadPrivateEvidence = (evidence) => {
  if (!evidence?.blob || typeof evidence.filename !== 'string') {
    throw new Error('Private evidence is unavailable');
  }

  const url = URL.createObjectURL(evidence.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = evidence.filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
