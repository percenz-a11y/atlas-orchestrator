import { SUPPORTED_CURRENCIES, type SupportedCurrency } from '../../domain/currency';

export interface CurrencySelectorProps {
  currencyCode: SupportedCurrency;
  onChange: (currencyCode: SupportedCurrency) => void;
}

export function CurrencySelector({ currencyCode, onChange }: CurrencySelectorProps) {
  return (
    <div>
      <label>
        Currency
        <select
          aria-label="Currency"
          value={currencyCode}
          onChange={(e) => onChange(e.target.value as SupportedCurrency)}
        >
          {SUPPORTED_CURRENCIES.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
      </label>
      <p>
        Changing currency only changes how amounts are displayed (symbol and formatting). Stored amounts are never
        recalculated or converted.
      </p>
    </div>
  );
}
