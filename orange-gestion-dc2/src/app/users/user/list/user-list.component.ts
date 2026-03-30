import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { UserService } from '../../services/user.service';
import { AuthService } from '../../../auth/services/auth.service';
import { User } from '../../user.model';
import { Router, ActivatedRoute } from '@angular/router';
import { ExportExcelComponent } from '../../../datacenter/export-excel.component';

// @Component déclare ce fichier comme un composant Angular.
// Il relie la logique TypeScript, le template HTML et le style CSS.
@Component({
  selector: 'app-user-list', // Nom du composant utilisé dans le HTML
  standalone: true, // Composant autonome (sans module Angular)
  imports: [CommonModule, RouterLink,ExportExcelComponent], // Modules utilisés dans le template
  templateUrl: './user-list.component.html', // Interface utilisateur
  styleUrl: './user-list.component.scss' // Styles du composant
})
export class UserListComponent implements OnInit {

  // Injection du service utilisateur pour communiquer avec le backend
  private userService = inject(UserService);

  // Injection du service d’authentification (logout, infos utilisateur)
  private authService = inject(AuthService);
  private router = inject(Router);

  // Liste des utilisateurs récupérés depuis le backend
  users = signal<User[]>([]);

  // Indique si les données sont en cours de chargement
  loading = signal(true);

  // Stocke l’id de l’utilisateur en cours de suppression
  deleteLoading = signal<number | null>(null);

  // Texte de recherche saisi par l’utilisateur
  searchTerm = signal('');

  // Rôle sélectionné pour le filtrage (ALL, ADMIN, TECH, etc.)
  selectedRole = signal<string>('ALL');

  // Liste filtrée des utilisateurs selon la recherche de full name et le rôle
  filteredUsers = computed(() => {
    return this.users().filter(user => {
      const matchesSearch =
        user.fullName.toLowerCase().includes(this.searchTerm().toLowerCase());

      const matchesRole =
        this.selectedRole() === 'ALL' || user.role === this.selectedRole();

      return matchesSearch && matchesRole;
    });
  });

  // Méthode appelée automatiquement au chargement du composant
  ngOnInit(): void {
    this.loadUsers();
  }

  // Récupère la liste des utilisateurs depuis le backend
  loadUsers(): void {
    this.loading.set(true);
    this.userService.findAll().subscribe({
      next: (data) => {
        this.users.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  // Supprime un utilisateur après confirmation
  deleteUser(id: number | undefined): void {
    if (!id || !confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) {
      return;
    }

    this.deleteLoading.set(id);
    this.userService.delete(id).subscribe({
      next: () => {
        // Met à jour la liste sans recharger toute la page
        this.users.update(users => users.filter(u => u.id !== id));
        this.deleteLoading.set(null);
      },
      error: () => {
        this.deleteLoading.set(null);
        alert('Erreur lors de la suppression');
      }
    });
  }



  // Déconnecte l’utilisateur et nettoie la session
  logout(): void {
    this.authService.logout();
  }

  goHome(): void { this.router.navigate(['/home']); }
}
