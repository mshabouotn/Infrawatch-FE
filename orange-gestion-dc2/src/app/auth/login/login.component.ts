import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { RouterModule } from '@angular/router';

// @Component indique à Angular que cette classe est un composant.
// Il permet de lier la logique TypeScript, le template HTML et le style CSS.
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule ,RouterModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  private authService = inject(AuthService); // Service d’authentification
  private router = inject(Router);// Service de navigation

  email = signal(''); // Champ email
  password = signal(''); // Champ mot de passe
  loading = signal(false); // Indique l’état de chargement
  error = signal(''); // Message d’erreur à afficher
  showPassword = signal(false);
togglePasswordVisibility(): void {
    this.showPassword.set(!this.showPassword());
  }


   // Méthode appelée lors de la soumission du formulaire
  onSubmit(): void {
    // Vérifie que tous les champs sont remplis
    if (!this.email() || !this.password()) {
      this.error.set('Veuillez remplir tous les champs');
      return;
    }

    this.loading.set(true); // Active le chargement
    this.error.set(''); // Réinitialise l’erreur
// Appel du service de login
    this.authService.login({
      email: this.email(),
      password: this.password()
    }).subscribe({
      next: () => { // Connexion réussie
        this.loading.set(false);
         const role = this.authService.getRole(); // Récupère le rôle
        //if (role === 'ADMIN'){
          this.router.navigate(['/home']); // Redirection selon le rôle
        //}
      },
      error: (err) => {   // Gestion des erreurs
        this.loading.set(false);
        if (err.status === 404) {
          this.error.set('Utilisateur non trouvé');
        } else if (err.status === 401) {
          this.error.set('mot de passe incorrect');
        } else if (err.status === 403) {
          this.error.set('Compte bloqué');
        }else {
          this.error.set('Erreur de connexion au serveur');
        }
      }
    });
  }


}
