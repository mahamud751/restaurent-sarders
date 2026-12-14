import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../theme';
import { parseLocalDateTime } from '../utils/format';
import { Sheet } from './Sheet';
import { Button, Chip, Input, Row, SwitchRow, T } from './ui';

export type FieldType =
  | 'text'
  | 'email'
  | 'phone'
  | 'number'
  | 'decimal'
  | 'password'
  | 'multiline'
  | 'switch'
  | 'select'
  | 'datetime'
  | 'date';

export interface Field {
  key: string;
  label: string;
  type?: FieldType;
  placeholder?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
  /** allow clearing a select (sends null) */
  allowEmpty?: boolean;
  help?: string;
  half?: boolean;
}

export type FormValues = Record<string, string | boolean>;

export function toFormValues(fields: Field[], src?: Record<string, unknown> | null): FormValues {
  const out: FormValues = {};
  fields.forEach(f => {
    const v = src?.[f.key];
    if (f.type === 'switch') {
      out[f.key] = typeof v === 'boolean' ? v : false;
    } else if ((f.type === 'datetime' || f.type === 'date') && typeof v === 'string' && v) {
      const d = new Date(v);
      const pad = (n: number) => String(n).padStart(2, '0');
      const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      out[f.key] = f.type === 'date' ? day : `${day} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    } else {
      out[f.key] = v === null || v === undefined ? '' : String(v);
    }
  });
  return out;
}

function convert(fields: Field[], values: FormValues, editing: boolean) {
  const body: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  fields.forEach(f => {
    const raw = values[f.key];
    if (f.type === 'switch') {
      body[f.key] = !!raw;
      return;
    }
    const s = String(raw ?? '').trim();
    if (!s) {
      if (f.required) {
        errors[f.key] = `${f.label} is required`;
      } else if (f.type === 'password') {
        // leave password untouched when blank
      } else {
        body[f.key] = editing ? null : undefined;
      }
      return;
    }
    switch (f.type) {
      case 'number':
      case 'decimal': {
        const n = Number(s.replace(',', '.'));
        if (Number.isNaN(n)) {
          errors[f.key] = 'Must be a number';
        } else {
          body[f.key] = f.type === 'number' ? Math.round(n) : n;
        }
        break;
      }
      case 'datetime':
      case 'date': {
        const d = parseLocalDateTime(s);
        if (!d) {
          errors[f.key] = f.type === 'date' ? 'Use YYYY-MM-DD' : 'Use YYYY-MM-DD HH:mm';
        } else {
          body[f.key] = d.toISOString();
        }
        break;
      }
      case 'email':
        if (!/^\S+@\S+\.\S+$/.test(s)) {
          errors[f.key] = 'Invalid email';
        }
        body[f.key] = s;
        break;
      default:
        body[f.key] = s;
    }
  });
  Object.keys(body).forEach(k => body[k] === undefined && delete body[k]);
  return { body, errors };
}

export function FormFields({
  fields,
  values,
  onChange,
  errors = {},
}: {
  fields: Field[];
  values: FormValues;
  onChange: (key: string, v: string | boolean) => void;
  errors?: Record<string, string>;
}) {
  return (
    <View style={styles.grid}>
      {fields.map(f => {
        const wrap = f.half ? styles.half : styles.fullW;
        if (f.type === 'switch') {
          return (
            <View key={f.key} style={styles.fullW}>
              <SwitchRow
                label={f.label}
                description={f.help}
                value={!!values[f.key]}
                onValueChange={v => onChange(f.key, v)}
              />
            </View>
          );
        }
        if (f.type === 'select') {
          return (
            <View key={f.key} style={[styles.fullW, styles.selectWrap]}>
              <T variant="label" style={styles.selectLabel}>{f.label}{f.required ? ' *' : ''}</T>
              <Row wrap gap={spacing.sm}>
                {f.allowEmpty && (
                  <Chip label="None" selected={!values[f.key]} onPress={() => onChange(f.key, '')} />
                )}
                {(f.options ?? []).map(o => (
                  <Chip
                    key={o.value}
                    label={o.label}
                    selected={values[f.key] === o.value}
                    onPress={() => onChange(f.key, o.value)}
                  />
                ))}
              </Row>
              {errors[f.key] ? <T variant="caption" color={colors.danger}>{errors[f.key]}</T> : null}
            </View>
          );
        }
        return (
          <View key={f.key} style={wrap}>
            <Input
              label={`${f.label}${f.required ? ' *' : ''}`}
              value={String(values[f.key] ?? '')}
              onChangeText={t => onChange(f.key, t)}
              placeholder={
                f.placeholder ??
                (f.type === 'datetime' ? 'YYYY-MM-DD HH:mm' : f.type === 'date' ? 'YYYY-MM-DD' : undefined)
              }
              secureTextEntry={f.type === 'password'}
              autoCapitalize={f.type === 'email' || f.type === 'password' ? 'none' : 'sentences'}
              keyboardType={
                f.type === 'number'
                  ? 'number-pad'
                  : f.type === 'decimal'
                  ? 'decimal-pad'
                  : f.type === 'email'
                  ? 'email-address'
                  : f.type === 'phone'
                  ? 'phone-pad'
                  : 'default'
              }
              multiline={f.type === 'multiline'}
              error={errors[f.key]}
            />
            {f.help ? <T variant="caption" style={styles.help}>{f.help}</T> : null}
          </View>
        );
      })}
    </View>
  );
}

/** Config-driven create/edit form in a bottom sheet. */
export function FormSheet({
  visible,
  onClose,
  title,
  fields,
  initial,
  onSubmit,
  submitLabel = 'Save',
  onDelete,
  deleteLabel = 'Delete',
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  fields: Field[];
  initial?: Record<string, unknown> | null;
  onSubmit: (body: Record<string, unknown>) => Promise<unknown>;
  submitLabel?: string;
  onDelete?: () => void;
  deleteLabel?: string;
}) {
  const editing = !!initial && 'id' in initial;
  const [values, setValues] = useState<FormValues>(() => toFormValues(fields, initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setValues(toFormValues(fields, initial));
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initial]);

  const submit = async () => {
    const { body, errors: errs } = convert(fields, values, editing);
    setErrors(errs);
    if (Object.keys(errs).length) {
      return;
    }
    setSaving(true);
    try {
      await onSubmit(body);
      onClose();
    } catch {
      // caller shows toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <Row gap={spacing.sm}>
          {onDelete && editing ? (
            <Button title={deleteLabel} variant="outline" onPress={onDelete} style={styles.flex} />
          ) : null}
          <Button title={submitLabel} onPress={submit} loading={saving} style={styles.flex2} />
        </Row>
      }>
      <FormFields
        fields={fields}
        values={values}
        errors={errors}
        onChange={(k, v) => setValues(s => ({ ...s, [k]: v }))}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flex2: { flex: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md },
  half: { width: '47.5%', flexGrow: 1 },
  fullW: { width: '100%' },
  selectWrap: { marginBottom: spacing.md, gap: 6 },
  selectLabel: { marginBottom: 2 },
  help: { marginTop: -8, marginBottom: spacing.md },
});
