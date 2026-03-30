import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Location } from '@angular/common';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { UserService } from '../../users/services/user.service';
import { AuthService } from '../../auth/services/auth.service';
import { User } from '../../users/user.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export class ProfileComponent implements OnInit {

  private userService = inject(UserService);
  private authService = inject(AuthService);
  private location    = inject(Location);

  // ── State signals ─────────────────────────────────────────────
  userId        = signal<number | null>(null);
  loading       = signal(false);
  submitLoading = signal(false);

  fullName  = signal('');
  email     = signal('');
  role      = signal<'ADMIN' | 'RESPONSABLE' | 'VISITEUR'>('RESPONSABLE');
  enabled   = signal(true);

  oldPassword = signal('');
  newPassword = signal('');

  showOldPassword = signal(false);
  showNewPassword = signal(false);

  oldPasswordVerified = signal(false);
  oldPasswordChecking = signal(false);
  oldPasswordError    = signal('');
  passwordError       = signal('');
  successMessage      = signal('');
  errorMessage        = signal('');

  // ── Debounce subject ──────────────────────────────────────────
  private oldPasswordInput$ = new Subject<string>();

  // ── Lifecycle ─────────────────────────────────────────────────
  ngOnInit(): void {
    // Déclenche verifyOldPassword 600ms après la dernière frappe
    this.oldPasswordInput$
      .pipe(
        debounceTime(600),
        distinctUntilChanged()
      )
      .subscribe(value => {
        if (value.trim()) {
          this.verifyOldPassword();
        }
      });

    this.loadCurrentUser();
  }

  // ── Chargement profil ─────────────────────────────────────────
  loadCurrentUser(): void {
    const token = this.authService.getToken();
    if (!token) { this.errorMessage.set('Aucun token trouvé. Veuillez vous reconnecter.'); return; }

    let payload: any;
    try { payload = JSON.parse(atob(token.split('.')[1])); }
    catch { this.errorMessage.set('Token invalide. Veuillez vous reconnecter.'); return; }

    const idFromToken = payload.id ?? payload.userId ?? null;
    if (idFromToken) {
      this.userId.set(Number(idFromToken));
      this.loadUser(Number(idFromToken));
      return;
    }

    const emailFromToken: string | null = payload.sub ?? payload.email ?? null;
    if (emailFromToken) {
      this.loading.set(true);
      this.userService.findAll().subscribe({
        next: (users: User[]) => {
          const found = users.find(u => u.email === emailFromToken);
          if (found?.id != null) {
            this.userId.set(Number(found.id));
            this.fillForm(found);
          } else {
            this.errorMessage.set('Utilisateur introuvable dans la base.');
          }
          this.loading.set(false);
        },
        error: () => { this.loading.set(false); this.errorMessage.set('Erreur lors du chargement du profil.'); }
      });
      return;
    }
    this.errorMessage.set('Token incomplet. Veuillez vous reconnecter.');
  }

  loadUser(id: number): void {
    this.loading.set(true);
    this.userService.findById(id).subscribe({
      next: (data: User) => { this.fillForm(data); this.loading.set(false); },
      error: () => { this.loading.set(false); this.errorMessage.set('Impossible de charger le profil.'); }
    });
  }

  private fillForm(data: User): void {
    this.fullName.set(data.fullName ?? '');
    this.email.set(data.email ?? '');
    this.role.set(data.role);
    this.enabled.set(data.enabled);
  }

  // ── Appelé à chaque frappe dans le champ ancien mdp ───────────
  onOldPasswordChange(value: string): void {
    this.oldPassword.set(value);
    // Reset l'état précédent immédiatement
    this.oldPasswordVerified.set(false);
    this.oldPasswordError.set('');
    this.newPassword.set('');
    this.passwordError.set('');
    // Envoie dans le debounce
    this.oldPasswordInput$.next(value);
  }

  // ── Vérification via POST /api/auth/login ─────────────────────
  verifyOldPassword(): void {
    const pwd = this.oldPassword().trim();
    if (!pwd) return;

    this.oldPasswordChecking.set(true);
    this.oldPasswordVerified.set(false);
    this.oldPasswordError.set('');

    this.userService.verifyPassword(this.email(), pwd).subscribe({
      next: () => {
        this.oldPasswordVerified.set(true);
        this.oldPasswordError.set('');
        this.oldPasswordChecking.set(false);
      },
      error: (err) => {
        this.oldPasswordChecking.set(false);
        this.oldPasswordVerified.set(false);
        if (err.status === 401) {
          this.oldPasswordError.set('Mot de passe actuel incorrect.');
        } else if (err.status === 403) {
          this.oldPasswordError.set('Compte désactivé. Contactez un administrateur.');
        } else if (err.status === 404) {
          this.oldPasswordError.set('Utilisateur introuvable.');
        } else {
          this.oldPasswordError.set('Impossible de vérifier. Réessayez.');
        }
      }
    });
  }

  // ── Validation nouveau mdp ────────────────────────────────────
  validatePassword(): void {
    const pwd = this.newPassword().trim();
    if (pwd && pwd.length < 4) {
      this.passwordError.set('Le mot de passe doit contenir au moins 4 caractères.');
    } else {
      this.passwordError.set('');
    }
  }

  toggleOldPasswordVisibility(): void { this.showOldPassword.update(v => !v); }
  toggleNewPasswordVisibility(): void { this.showNewPassword.update(v => !v); }

  clearMessages(): void { this.successMessage.set(''); this.errorMessage.set(''); }

  getInitials(): string {
    const parts = (this.fullName() ?? '').trim().split(' ').filter(p => p.length > 0);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return '?';
  }

  goBack(): void { this.location.back(); }

  // ── Soumission ────────────────────────────────────────────────
  onSubmit(): void {
    this.clearMessages();

    if (this.newPassword().trim()) {
      if (!this.oldPassword().trim()) {
        this.oldPasswordError.set('Veuillez saisir votre ancien mot de passe.');
        return;
      }
      if (!this.oldPasswordVerified()) {
        this.oldPasswordError.set('Veuillez valider votre ancien mot de passe.');
        return;
      }
      if (this.passwordError()) return;
    }

    const id = this.userId();
    if (!id) { this.errorMessage.set('Session invalide. Veuillez vous reconnecter.'); return; }

    this.submitLoading.set(true);

    const payload: any = {
      id,
      fullName: this.fullName().trim(),
      email: this.email(),
      role: this.role(),
      enabled: this.enabled()
    };

    if (this.newPassword().trim()) {
      payload.password    = this.newPassword().trim();
      payload.oldPassword = this.oldPassword().trim();
    }

    this.userService.update(id, payload).subscribe({
      next: (updated: User) => {
        this.submitLoading.set(false);
        this.fullName.set(updated.fullName);
        this.oldPassword.set('');
        this.newPassword.set('');
        this.oldPasswordVerified.set(false);
        this.successMessage.set('Votre profil a été mis à jour avec succès.');
        setTimeout(() => this.goBack(), 1500);
      },
      error: (err) => {
        this.submitLoading.set(false);
        if (err.status === 403) {
          this.errorMessage.set('Accès refusé. Vérifiez votre mot de passe actuel.');
        } else if (err.status === 404) {
          this.errorMessage.set('Utilisateur introuvable.');
        } else {
          this.errorMessage.set('Une erreur est survenue. Veuillez réessayer.');
        }
      }
    });
  }
}
