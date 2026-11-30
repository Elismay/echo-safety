import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, X } from 'lucide-react';

const normalizeValue = (value) => value.trim().replace(/\s+/g, ' ');

const MultiValueInput = ({
  label,
  values,
  suggestions,
  onChange,
  disabled = false,
}) => {
  const { t } = useTranslation('volunteers');
  const [input, setInput] = useState('');
  const [editingValue, setEditingValue] = useState(null);
  const selectedValues = Array.isArray(values) ? values : [];
  const selected = new Set(
    selectedValues.map((value) => value.toLocaleLowerCase()),
  );

  const addValue = () => {
    const nextValue = normalizeValue(input);
    if (!nextValue) return;

    const nextValues = editingValue
      ? selectedValues.filter((value) => value !== editingValue)
      : [...selectedValues];
    const duplicate = nextValues.some(
      (value) => value.toLocaleLowerCase() === nextValue.toLocaleLowerCase(),
    );

    if (!duplicate) {
      onChange([...nextValues, nextValue]);
    }

    setInput('');
    setEditingValue(null);
  };

  const removeValue = (value) => {
    onChange(selectedValues.filter((item) => item !== value));
    if (editingValue === value) {
      setEditingValue(null);
      setInput('');
    }
  };

  const toggleSuggestion = (value) => {
    if (selected.has(value.toLocaleLowerCase())) {
      removeValue(
        selectedValues.find(
          (item) => item.toLocaleLowerCase() === value.toLocaleLowerCase(),
        ),
      );
      return;
    }
    onChange([...selectedValues, value]);
  };

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-fog-silver">{label}</legend>
      {suggestions.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {suggestions.map(({ value, label: suggestionLabel }) => {
            const isSelected = selected.has(value.toLocaleLowerCase());
            return (
              <button
                key={value}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                onClick={() => toggleSuggestion(value)}
                className={`rounded-full border px-3 py-1.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-rain-mist disabled:cursor-not-allowed disabled:opacity-60 ${
                  isSelected
                    ? 'border-rain-mist/50 bg-rain-blue/35 text-fog-silver'
                    : 'border-rain-mist/20 bg-storm-navy/25 text-cloud-grey hover:bg-rain-blue/20'
                }`}
              >
                {suggestionLabel}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex gap-2">
        <input
          value={input}
          disabled={disabled}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              addValue();
            }
            if (event.key === 'Escape' && editingValue) {
              setInput('');
              setEditingValue(null);
            }
          }}
          placeholder={t('customValuePlaceholder')}
          aria-label={label}
          maxLength={120}
          className="min-w-0 flex-1 rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-3 py-2.5 text-sm text-fog-silver placeholder:text-cloud-grey/60 focus:border-rain-mist/60 focus:outline-none focus:ring-2 focus:ring-rain-mist/20 disabled:opacity-60"
        />
        <button
          type="button"
          onClick={addValue}
          disabled={disabled || !input.trim()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rain-mist/25 px-3 py-2.5 text-sm text-fog-silver hover:bg-rain-blue/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rain-mist disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('addValue')}
        </button>
      </div>

      {selectedValues.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label={t('selectedValues', { label })}>
          {selectedValues.map((value) => (
            <li
              key={value}
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-rain-mist/25 bg-rain-blue/15 py-1 ps-3 pe-1 text-xs text-fog-silver"
            >
              <span className="max-w-[18rem] truncate">{value}</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setInput(value);
                  setEditingValue(value);
                }}
                aria-label={t('editValue', { value })}
                className="rounded-full p-1 text-cloud-grey hover:bg-rain-blue/30 hover:text-fog-silver focus-visible:outline focus-visible:outline-2 focus-visible:outline-rain-mist disabled:opacity-50"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => removeValue(value)}
                aria-label={t('removeValue', { value })}
                className="rounded-full p-1 text-cloud-grey hover:bg-red-400/20 hover:text-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rain-mist disabled:opacity-50"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-cloud-grey">{t('noValuesSelected')}</p>
      )}
    </fieldset>
  );
};

export default MultiValueInput;
