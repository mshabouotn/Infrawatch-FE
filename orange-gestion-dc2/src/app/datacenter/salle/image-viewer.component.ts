import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule, Location } from '@angular/common';

@Component({
  selector: 'app-image-viewer',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="image-viewer-container">
      <button class="btn-back" (click)="goBack()">
        ← Retour
      </button>

      <img
        *ngIf="imagePath as photo"
        [src]="getImageUrl(photo)"
        alt="Salle"
        class="image"
      />
    </div>
  `,
  styles: [`
    .image-viewer-container {
      width: 100vw;
      height: 100vh;
      background: #f5f7fa;
      display: flex;
      justify-content: center;
      align-items: center;
    }

    .image {
      max-width: 90%;
      max-height: 90%;
      object-fit: contain;
      box-shadow: 0 10px 30px rgba(0,0,0,0.3);
      border-radius: 10px;
    }

    .btn-back {
      position: fixed;
      top: 20px;
      left: 20px;
      z-index: 1000;

      padding: 10px 16px;
      font-size: 0.95rem;
      font-weight: 600;

      background: #c95811;
      color: #fff;

      border: none;
      border-radius: 8px;
      cursor: pointer;

      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.25);
      transition: all 0.2s ease;
    }

    .btn-back:hover {
      background: #8c1a00;
      transform: translateY(-1px);
    }
  `]
})
export class ImageViewerComponent implements OnInit {

  private route = inject(ActivatedRoute);
  private location = inject(Location);

  imagePath: string | null = null;

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.imagePath = params['photo'] ?? null;
      console.log('IMAGE PATH =', this.imagePath);
    });
  }

  getImageUrl(photo: string): string {
    return `http://localhost:8086/uploads/${photo}`;
  }

  goBack() {
    this.location.back();
  }
}
