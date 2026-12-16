import { MOCK_OCR_FIELDS_BY_CATEGORY } from '../constants/mockOcrData';

/**
 * Mock OCR service.
 * Replace this implementation with the MngWell backend OCR API in a future phase.
 */
export async function extractDocumentDetails(file, documentInfo) {
  const category = documentInfo?.category || 'Other';
  const templateFields =
    MOCK_OCR_FIELDS_BY_CATEGORY[category] || MOCK_OCR_FIELDS_BY_CATEGORY.Other;

  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        success: true,
        fileName: file?.name || 'document',
        fields: templateFields.map((field) => ({ ...field })),
      });
    }, 2800);
  });
}

