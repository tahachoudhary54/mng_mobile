export const SaveFormat = { JPEG: 'jpeg', PNG: 'png' };

export const calls = [];

export async function manipulateAsync(uri, actions, options) {
  calls.push({ uri, actions, options });
  const manipulatedUri = uri.replace(/(\.[^/.]+)?$/, '_manipulated.jpg');
  const { files } = await import('./expo-file-system.mjs');
  files.set(manipulatedUri, 'x'.repeat(500));
  return { uri: manipulatedUri, width: 1400, height: 1000 };
}
