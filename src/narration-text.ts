export const originalExplanation = 'The orange area marks tissue outlined in the supplied tumor annotation for this sample MRI. The yellow marker points to a spot inside that outline. The crosshair shows that same spot from three directions on the scan.';
export const predictionExplanation = 'The blue-green area shows where the experimental AI model predicted tumor tissue in this sample MRI. Tap the yellow marker to locate a point inside the prediction on the three scan views.';
export const consultationQuestions = [
  'Can you show me where this area appears on the scan?',
  'What does the radiology report say about this area?',
];

export function explainRegion(hasAnnotation: boolean) {
  return hasAnnotation
    ? 'The supplied tumor outline overlaps this atlas region in the sample MRI. Open the linked slices to see the annotation.'
    : 'The tumor outline supplied with this sample does not overlap this atlas region.';
}
