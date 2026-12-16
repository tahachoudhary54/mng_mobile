import React from 'react';
import { AppTextInput } from '../index';

export default function ExtractedFieldInput({
  label,
  value,
  onChangeText,
  error,
  required = false,
}) {
  return (
    <AppTextInput
      label={required ? `${label} *` : label}
      value={value}
      onChangeText={onChangeText}
      placeholder={`Enter ${label.toLowerCase()}`}
      error={error}
    />
  );
}

