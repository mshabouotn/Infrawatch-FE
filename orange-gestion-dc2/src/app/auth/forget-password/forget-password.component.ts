import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { signal } from '@angular/core';

@Component({
  selector: 'app-forget-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './forget-password.component.html',
  styleUrls: ['./forget-password.component.scss']
})
export class ForgetPasswordComponent {
  email = signal('');
  loading = signal(false);
  message = signal('');
  error = signal('');

  constructor(private authService: AuthService, private router: Router) {}

  validateEmail(email: string): boolean {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

onSubmit(): void {
  if (!this.email()) {
    this.error.set('Veuillez entrer votre email');
    return;
  }

  if (!this.validateEmail(this.email())) {
    this.error.set('Veuillez entrer une adresse email valide');
    return;
  }

  this.loading.set(true);
  this.error.set('');
  this.message.set('');

  this.authService.forgotPassword(this.email().trim().toLowerCase()).subscribe({
    next: (res: any) => {
      this.loading.set(false);
      this.message.set(res?.message || 'Lien envoyé ! Vérifiez votre email.');
    },
    error: (err) => {
      this.loading.set(false);
      if (err.status === 404) {
        this.error.set('Utilisateur non trouvé');
      } else {
        this.error.set(err?.error?.error || 'Une erreur est survenue');
      }
    }
  });
}

  goBack() {
    this.router.navigate(['/login']);
  }
}
