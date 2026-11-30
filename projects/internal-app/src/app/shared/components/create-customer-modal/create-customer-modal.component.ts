import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UserManagementService } from '../../../core/services/user-management.service';
import { UserProfile } from '../../../core/models/user.model';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-create-customer-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './create-customer-modal.component.html',
  styleUrls: ['./create-customer-modal.component.css']
})
export class CreateCustomerModalComponent {
  @Input() isOpen = false;
  @Output() close = new EventEmitter<void>();
  @Output() customerCreated = new EventEmitter<UserProfile>();

  private userService = inject(UserManagementService);
  private toast = inject(ToastService);

  displayName = '';
  email = '';
  phone = '';
  company = '';
  rfc = '';
  zipCode = '';

  isSaving = false;

  closeModal() {
    this.close.emit();
  }

  async saveCustomer() {
    if (!this.displayName || !this.displayName.trim()) {
      this.toast.error('El nombre del cliente es obligatorio');
      return;
    }

    if (!this.email || !this.email.includes('@')) {
      this.toast.error('Ingresa un correo electrónico válido');
      return;
    }

    this.isSaving = true;

    try {
      const newCust = await this.userService.createCustomer({
        displayName: this.displayName.trim(),
        email: this.email.trim().toLowerCase(),
        phone: this.phone.trim(),
        company: this.company.trim(),
        rfc: this.rfc.trim().toUpperCase(),
        zipCode: this.zipCode.trim()
      });

      this.toast.success(`Cliente ${newCust.displayName} creado correctamente`);
      this.customerCreated.emit(newCust);
      this.resetForm();
      this.closeModal();
    } catch (err: any) {
      console.error('[CreateCustomerModal] Error:', err);
      this.toast.error(err.message || 'Error al guardar el cliente');
    } finally {
      this.isSaving = false;
    }
  }

  private resetForm() {
    this.displayName = '';
    this.email = '';
    this.phone = '';
    this.company = '';
    this.rfc = '';
    this.zipCode = '';
  }
}
