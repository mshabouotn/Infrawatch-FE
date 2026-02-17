import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reset-password.component.html',
  styleUrls: ['./reset-password.component.scss']
})
export class ResetPasswordComponent {
  token = signal('');
  password = signal('');
  confirmPassword = signal('');
  showPassword1 = signal(false);
  showPassword2 = signal(false);
  loading = signal(false);
  message = signal('');
  error = signal('');

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService
  ) {}

  ngOnInit() {
    const t = this.route.snapshot.queryParamMap.get('token') || '';
    if (!t) {
      this.error.set('Token manquant. Veuillez utiliser le lien envoyé par email.');
    }
    this.token.set(t);
  }

  togglePassword1() {
    this.showPassword1.set(!this.showPassword1());
  }

  togglePassword2() {
    this.showPassword2.set(!this.showPassword2());
  }

  onSubmit() {
    if (this.password().length < 4) {
      this.error.set('Le mot de passe doit contenir au moins 4 caractères');
      return;
    }
    if (this.password() !== this.confirmPassword()) {
      this.error.set('Les mots de passe ne correspondent pas');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.message.set('');

    this.authService.resetPassword(this.token(), this.password()).subscribe({
      next: (res: any) => {
        this.loading.set(false);
        this.message.set(res.message || 'Mot de passe réinitialisé !');
        setTimeout(() => this.router.navigate(['/login']), 3000);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.error || 'Une erreur est survenue');
      }
    });
  }

  goBack() {
    this.router.navigate(['/login']);
  }
}
