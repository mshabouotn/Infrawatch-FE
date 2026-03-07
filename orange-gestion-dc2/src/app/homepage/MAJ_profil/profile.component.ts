import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Location } from '@angular/common';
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

  userId        = signal<number | null>(null);
  loading       = signal(false);
  submitLoading = signal(false);
  showPassword  = signal(false);
  passwordError = signal('');
  successMessage = signal('');
  errorMessage   = signal('');


  fullName = '';
  email    = '';
  password = '';
  role: 'ADMIN' | 'RESPONSABLE' | 'VISITEUR' = 'RESPONSABLE';
  enabled  = true;

  ngOnInit(): void {
    const token = this.authService.getToken();
    if (token) {
      try {
        const p = JSON.parse(atob(token.split('.')[1]));
        console.log('[Profile] JWT payload :', p);
      } catch {}
    }

    this.loadCurrentUser();
  }

  /**
   * Stratégie en 2 étapes :
   * 1. Si le token contient un id numérique → on l'utilise directement
   * 2. Sinon on utilise l'email (payload.sub) pour trouver l'utilisateur
   */
  loadCurrentUser(): void {
    const token = this.authService.getToken();
    if (!token) {
      this.errorMessage.set('Aucun token trouvé. Veuillez vous reconnecter.');
      return;
    }

    let payload: any;
    try {
      payload = JSON.parse(atob(token.split('.')[1]));
    } catch {
      this.errorMessage.set('Token invalide. Veuillez vous reconnecter.');
      return;
    }

    // Cas 1 : id présent dans le token
    const idFromToken = payload.id ?? payload.userId ?? null;
    if (idFromToken) {
      this.userId.set(Number(idFromToken));
      this.loadUser(Number(idFromToken));
      return;
    }

    // Cas 2 : pas d'id → on cherche par email (sub)
    const emailFromToken: string | null = payload.sub ?? payload.email ?? null;
    if (emailFromToken) {
      this.loading.set(true);
      this.userService.findAll().subscribe({
        next: (users: User[]) => {
          const found = users.find(u => u.email === emailFromToken);
          if (found && found.id != null) {
            this.userId.set(Number(found.id));
            this.fullName = found.fullName ?? '';
            this.email    = found.email    ?? '';
            this.role     = found.role;
            this.enabled  = found.enabled;
            this.password = '';
            this.loading.set(false);
          } else {
            this.loading.set(false);
            this.errorMessage.set('Utilisateur introuvable dans la base.');
          }
        },
        error: () => {
          this.loading.set(false);
          this.errorMessage.set('Erreur lors du chargement du profil.');
        }
      });
      return;
    }

    this.errorMessage.set('Token incomplet. Veuillez vous reconnecter.');
  }

  loadUser(id: number): void {
    this.loading.set(true);
    this.userService.findById(id).subscribe({
      next: (data: User) => {
        this.fullName = data.fullName ?? '';
        this.email    = data.email    ?? '';
        this.role     = data.role;
        this.enabled  = data.enabled;
        this.password = '';
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('Impossible de charger le profil.');
      }
    });
  }

  togglePasswordVisibility(): void {
    this.showPassword.update(v => !v);
  }

  validatePassword(): boolean {
    if (this.password && this.password.length < 4) {
      this.passwordError.set('Le mot de passe doit contenir au moins 4 caractères.');
      return false;
    }
    this.passwordError.set('');
    return true;
  }

  clearMessages(): void {
    this.successMessage.set('');
    this.errorMessage.set('');
  }

  getInitials(): string {
    const parts = (this.fullName ?? '').trim().split(' ').filter(p => p.length > 0);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return '?';
  }

  goBack(): void {
    this.location.back();
  }

  onSubmit(): void {
    this.clearMessages();

    // fullName  : on garde l'ancien si vide
    if (!this.validatePassword()) return;

    const id = this.userId();
    if (!id) {
      this.errorMessage.set('Session invalide. Veuillez vous reconnecter.');
      return;
    }

    this.submitLoading.set(true);

    const trimmedPwd = this.password.trim();

    // On construit le payload SANS la clé password si vide
    // Jackson ne verra pas le champ → backend garde l'ancien hash
    const base = { id, fullName: this.fullName.trim(), email: this.email, role: this.role, enabled: this.enabled };
    const payload: User = trimmedPwd ? { ...base, password: trimmedPwd } : { ...base };

    this.userService.update(id, payload).subscribe({
      next: (updated: User) => {
        this.submitLoading.set(false);
        this.fullName = updated.fullName;
        this.password = '';
        this.successMessage.set('Votre profil a été mis à jour avec succès.');
        setTimeout(() => this.goBack(), 1500);
      }
      ,
      error: (err) => {
        this.submitLoading.set(false);
        if (err.status === 403) {
          this.errorMessage.set("Accès refusé. Vous n'êtes pas autorisé.");
        } else if (err.status === 404) {
          this.errorMessage.set('Utilisateur introuvable.');
        } else {
          this.errorMessage.set('Une erreur est survenue. Veuillez réessayer.');
        }
      }
    });
  }
}
