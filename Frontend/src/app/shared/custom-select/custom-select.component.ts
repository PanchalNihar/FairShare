import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  forwardRef,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface SelectOption {
  value: string;
  label: string;
  badge?: string;
}

@Component({
  selector: 'app-custom-select',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './custom-select.component.html',
  styleUrls: ['./custom-select.component.css'],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CustomSelectComponent),
      multi: true,
    },
  ],
})
export class CustomSelectComponent implements ControlValueAccessor {
  @Input() options: SelectOption[] = [];
  @Input() placeholder: string = 'Select an option';
  @Input() disabled: boolean = false;
  @Input() compact: boolean = false;

  @Output() valueChange = new EventEmitter<string>();

  value: string = '';
  isOpen: boolean = false;
  highlightedIndex: number = -1;

  private onChange: (val: string) => void = () => {};
  private onTouched: () => void = () => {};

  constructor(private elementRef: ElementRef<HTMLElement>) {}

  writeValue(val: string): void {
    this.value = val ?? '';
  }

  registerOnChange(fn: (val: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  get selectedOption(): SelectOption | undefined {
    return this.options.find((opt) => opt.value === this.value);
  }

  get displayLabel(): string {
    return this.selectedOption ? this.selectedOption.label : this.placeholder;
  }

  toggleDropdown(): void {
    if (this.disabled) return;
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      const idx = this.options.findIndex((o) => o.value === this.value);
      this.highlightedIndex = idx >= 0 ? idx : 0;
    } else {
      this.onTouched();
    }
  }

  selectOption(option: SelectOption): void {
    if (this.disabled) return;
    const changed = this.value !== option.value;
    this.value = option.value;
    this.onChange(this.value);
    this.onTouched();
    this.isOpen = false;
    if (changed) {
      this.valueChange.emit(this.value);
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    if (this.disabled) return;

    if (event.key === 'Escape') {
      if (this.isOpen) {
        event.preventDefault();
        this.isOpen = false;
        this.onTouched();
      }
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!this.isOpen) {
        this.toggleDropdown();
      } else if (
        this.highlightedIndex >= 0 &&
        this.highlightedIndex < this.options.length
      ) {
        this.selectOption(this.options[this.highlightedIndex]);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!this.isOpen) {
        this.toggleDropdown();
      } else if (this.options.length > 0) {
        this.highlightedIndex =
          (this.highlightedIndex + 1) % this.options.length;
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.isOpen) {
        this.toggleDropdown();
      } else if (this.options.length > 0) {
        this.highlightedIndex =
          (this.highlightedIndex - 1 + this.options.length) %
          this.options.length;
      }
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (
      this.isOpen &&
      !this.elementRef.nativeElement.contains(event.target as Node)
    ) {
      this.isOpen = false;
      this.onTouched();
    }
  }
}
