import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import DocumentPreview from '../../components/documents/DocumentPreview';
import OcrProcessingView from '../../components/documents/OcrProcessingView';
import { useAuth } from '../../context/AuthContext';
import { fetchFoldersList } from '../../services/documentsService';
import {
  buildEditableFieldsFromOcr,
  MAX_UPLOAD_SIZE_BYTES,
  prepareUploadFile,
  runDocumentOcr,
} from '../../services/uploadService';
import { theme } from '../../theme';

const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'pdf'];

function getFileExtension(name = '') {
  const parts = String(name).split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
}

export default function DocumentUploadScreen({ navigation, route }) {
  const { token, logout } = useAuth();
  const defaultFolderId = route?.params?.defaultFolderId || '';
  const [step, setStep] = useState('select'); // 'select' | 'preview' | 'processing'
  const [selectedFile, setSelectedFile] = useState(null);
  const [pickerError, setPickerError] = useState('');

  const [folders, setFolders] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [ocrError, setOcrError] = useState('');

  const loadFolders = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetchFoldersList(token);
      setFolders(res.folders);
      if (res.folders.length > 0) {
        const preferred = defaultFolderId
          ? res.folders.find((f) => f.id === defaultFolderId)
          : null;
        setSelectedFolder((prev) => prev || preferred || res.folders[0]);
      }
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        await logout();
      }
    }
  }, [token, logout, defaultFolderId]);

  useEffect(() => {
    loadFolders();
  }, [loadFolders]);

  const validateAndSetFile = async (rawFile) => {
    const ext = getFileExtension(rawFile.name);
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setPickerError('Unsupported file type. Please select JPG, JPEG, PNG, or PDF.');
      return;
    }
    if (rawFile.size && rawFile.size > MAX_UPLOAD_SIZE_BYTES) {
      setPickerError('File is too large. Maximum supported size is 10 MB.');
      return;
    }
    setPickerError('');
    setOcrError('');

    const file = await prepareUploadFile(rawFile);
    const finalExt = getFileExtension(file.name) || ext;
    setSelectedFile({
      uri: file.uri,
      name: file.name,
      size: file.size || 0,
      mimeType:
        file.mimeType ||
        (finalExt === 'pdf'
          ? 'application/pdf'
          : finalExt === 'png'
          ? 'image/png'
          : 'image/jpeg'),
      type: finalExt === 'pdf' ? 'PDF' : finalExt.toUpperCase(),
    });
    setStep('preview');
  };

  const handleTakePhoto = async () => {
    setPickerError('');
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setPickerError('Camera permission is required to take a photo.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.75,
      allowsEditing: false,
    });

    if (!result.canceled && result.assets?.length > 0) {
      const asset = result.assets[0];
      const name = asset.fileName || `photo_${Date.now()}.jpg`;
      await validateAndSetFile({
        uri: asset.uri,
        name,
        size: asset.fileSize,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    }
  };

  const handlePickFromGallery = async () => {
    setPickerError('');
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setPickerError('Gallery permission is required to choose an image.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
      allowsMultipleSelection: false,
    });

    if (!result.canceled && result.assets?.length > 0) {
      const asset = result.assets[0];
      const name = asset.fileName || `image_${Date.now()}.jpg`;
      await validateAndSetFile({
        uri: asset.uri,
        name,
        size: asset.fileSize,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    }
  };

  const handleBrowseFiles = async () => {
    setPickerError('');
    const result = await DocumentPicker.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'application/pdf'],
      multiple: false,
      copyToCacheDirectory: true,
    });

    if (!result.canceled && result.assets?.length > 0) {
      const asset = result.assets[0];
      await validateAndSetFile({
        uri: asset.uri,
        name: asset.name,
        size: asset.size,
        mimeType: asset.mimeType,
      });
    }
  };

  const navigateToReview = (ocrData, ocrFailed = false) => {
    const fallbackTitle =
      selectedFile?.name?.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() ||
      'Document';
    const { fields, extractedCount } = buildEditableFieldsFromOcr(ocrData, fallbackTitle);

    navigation.navigate('OcrReview', {
      file: selectedFile,
      folders,
      documentInfo: {
        name: ocrData?.title || fallbackTitle,
        category: ocrData?.docType || 'Other',
        folderId: selectedFolder?.id || folders[0]?.id || '',
        folderName: selectedFolder?.name || folders[0]?.name || 'Personal Records',
      },
      extractedFields: fields,
      extractedCount,
      expiryCalculation: ocrData?.expiryCalculation || null,
      ocrFailed,
    });
  };

  const handleStartOcr = async () => {
    if (!selectedFile) return;

    setOcrError('');
    setStep('processing');

    try {
      const ocrData = await runDocumentOcr(selectedFile, token);
      setStep('preview');
      navigateToReview(ocrData, false);
    } catch (err) {
      setStep('preview');
      setOcrError(
        err?.message ||
          'OCR could not read this file right now. You can retry or continue and enter details manually.'
      );
    }
  };

  const handleBack = () => {
    if (step === 'preview') {
      setOcrError('');
      setStep('select');
    } else {
      navigation.goBack();
    }
  };

  return (
    <ScreenContainer scrollable={step !== 'processing'} edges={['top']}>
      {step !== 'processing' ? (
        <View style={styles.header}>
          <Pressable
            onPress={handleBack}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={20} color={theme.colors.deepNavy} />
          </Pressable>
          <View>
            <AppText size="lg" weight="bold" color="navy">
              Upload Document
            </AppText>
            <AppText size="xs" color="secondary">
              {step === 'select' && 'Step 1 of 2 · Select file'}
              {step === 'preview' && 'Step 2 of 2 · Preview & scan'}
            </AppText>
          </View>
        </View>
      ) : null}

      {step === 'select' ? (
        <View>
          <AppCard style={styles.optionCard}>
            <Pressable onPress={handleTakePhoto} style={styles.optionRow}>
              <View style={styles.optionIcon}>
                <Ionicons
                  name="camera-outline"
                  size={24}
                  color={theme.colors.primaryBlue}
                />
              </View>
              <View style={styles.optionText}>
                <AppText size="md" weight="semibold" color="navy">
                  Take Photo
                </AppText>
                <AppText size="xs" color="secondary">
                  Capture a document using your camera
                </AppText>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={theme.colors.secondaryText}
              />
            </Pressable>
          </AppCard>

          <AppCard style={styles.optionCard}>
            <Pressable onPress={handlePickFromGallery} style={styles.optionRow}>
              <View style={styles.optionIcon}>
                <Ionicons
                  name="images-outline"
                  size={24}
                  color={theme.colors.primaryBlue}
                />
              </View>
              <View style={styles.optionText}>
                <AppText size="md" weight="semibold" color="navy">
                  Choose from Gallery
                </AppText>
                <AppText size="xs" color="secondary">
                  Select a JPG, JPEG, or PNG photo (max 10 MB)
                </AppText>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={theme.colors.secondaryText}
              />
            </Pressable>
          </AppCard>

          <AppCard style={styles.optionCard}>
            <Pressable onPress={handleBrowseFiles} style={styles.optionRow}>
              <View style={styles.optionIcon}>
                <Ionicons
                  name="document-attach-outline"
                  size={24}
                  color={theme.colors.primaryBlue}
                />
              </View>
              <View style={styles.optionText}>
                <AppText size="md" weight="semibold" color="navy">
                  Browse Files
                </AppText>
                <AppText size="xs" color="secondary">
                  Select a PDF or image from your device (max 10 MB)
                </AppText>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={theme.colors.secondaryText}
              />
            </Pressable>
          </AppCard>

          {pickerError ? (
            <AppText size="sm" color="error" style={styles.errorText}>
              {pickerError}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {step === 'preview' ? (
        <View>
          {ocrError ? (
            <View style={styles.ocrErrorBanner}>
              <AppText size="xs" color="error" style={styles.ocrErrorText}>
                {ocrError}
              </AppText>
              <Pressable
                onPress={() => navigateToReview(null, true)}
                hitSlop={8}
              >
                <AppText size="xs" weight="semibold" color="brand">
                  Continue without OCR →
                </AppText>
              </Pressable>
            </View>
          ) : null}
          <DocumentPreview file={selectedFile} />
          <PrimaryButton
            title={ocrError ? 'Retry Scan & Extract Details' : 'Scan & Extract Details'}
            onPress={handleStartOcr}
            style={styles.primaryBtn}
          />
          <SecondaryButton
            title="Change Document"
            onPress={() => {
              setOcrError('');
              setStep('select');
            }}
          />
        </View>
      ) : null}

      {step === 'processing' ? <OcrProcessingView file={selectedFile} /> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCard: {
    marginBottom: theme.spacing.md,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
  },
  errorText: {
    marginTop: theme.spacing.sm,
  },
  primaryBtn: {
    marginBottom: theme.spacing.sm,
  },
  formCard: {
    padding: theme.spacing.lg,
  },
  ocrErrorBanner: {
    backgroundColor: theme.colors.errorLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm + 2,
    marginBottom: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  ocrErrorText: {
    marginBottom: 2,
  },
  fieldLabel: {
    marginBottom: theme.spacing.xs,
  },
  chipsScroll: {
    marginBottom: theme.spacing.md,
  },
  chipsRow: {
    gap: theme.spacing.xs,
  },
  chip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs + 2,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
});
