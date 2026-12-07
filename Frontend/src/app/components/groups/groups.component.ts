import { Component, OnInit, OnDestroy, ViewEncapsulation } from '@angular/core';
import { Router } from '@angular/router';
import { GroupService } from '../../services/group.service';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../navbar/navbar.component';
import { CustomModalComponent } from '../../shared/custom-modal/custom-modal.component';
import { CustomSelectComponent, SelectOption } from '../../shared/custom-select/custom-select.component';
import { Subscription } from 'rxjs';
import { UserSearch } from '../../services/group.service';
import { AuthService } from '../../services/auth.service';
@Component({
  selector: 'app-groups',
  templateUrl: './groups.component.html',
  styleUrls: ['./groups.component.css'],
  imports: [FormsModule, CommonModule, NavbarComponent, CustomModalComponent, CustomSelectComponent],
  encapsulation: ViewEncapsulation.None,
})
export class GroupsComponent implements OnInit, OnDestroy {
  groups: any[] = [];
  groupName = '';
  groupDescription = '';
  selectedCurrency = 'INR';
  currencyOptions: SelectOption[] = [
    { value: 'INR', label: 'INR (₹)', badge: '₹' },
    { value: 'USD', label: 'USD ($)', badge: '$' },
    { value: 'EUR', label: 'EUR (€)', badge: '€' },
    { value: 'GBP', label: 'GBP (£)', badge: '£' },
    { value: 'CAD', label: 'CAD ($)', badge: 'C$' },
    { value: 'AUD', label: 'AUD ($)', badge: 'A$' },
  ];
  qrCodeurl: string | null = null;
  isModalOpen = false;
  modalTitle = '';
  modalMessage = '';
  modalType: 'success' | 'error' | 'warning' | 'info' = 'info';

  isConfirmMode = false;
  groupToDelete: any = null;

  newMember = '';
  searchResults: UserSearch[] = [];
  manageNewMember = '';
  manageSearchResults: UserSearch[] = [];
  selectedMembers: UserSearch[] = [];
  selectedGroupForManage: any = null;
  currentUser: any = null;

  private groupsSubscription?: Subscription;
  private authSubscription?: Subscription;

  constructor(
    private router: Router,
    private groupService: GroupService,
    private authService: AuthService,
  ) {}

  ngOnInit(): void {
    this.groupsSubscription = this.groupService.groups$.subscribe({
      next: (groups) => {
        this.groups = groups;
        if (this.selectedGroupForManage) {
          const updated = groups.find((g) => g._id === this.selectedGroupForManage._id);
          if (updated) {
            this.selectedGroupForManage = updated;
          }
        }
      },
      error: (err) => {
        console.error(err);

        this.openModal('Error', 'Unable to load groups.', 'error');
      },
    });

    this.authSubscription = this.authService.currentUser$.subscribe({
      next: (user) => {
        this.currentUser = user;
      },
    });
  }

  ngOnDestroy(): void {
    this.groupsSubscription?.unsubscribe();
    this.authSubscription?.unsubscribe();
  }

  openModal(
    title: string,
    message: string,
    type: 'success' | 'error' | 'warning' | 'info' = 'info',
  ) {
    this.modalTitle = title;
    this.modalMessage = message;
    this.modalType = type;
    this.isConfirmMode = false;
    this.isModalOpen = true;
  }

  closeModal() {
    this.isModalOpen = false;
    this.isConfirmMode = false;
    this.groupToDelete = null;
  }

  onModalConfirm() {
    this.closeModal();
    if (this.isConfirmMode && this.groupToDelete) {
      this.executeDeleteGroup(this.groupToDelete);
    }
  }

  async addGroup() {
    if (!this.groupName.trim()) {
      return;
    }

    try {
      const membersPayload = this.selectedMembers.map((m) => {
        if (m._id) {
          return m._id;
        }
        return {
          username: m.username,
          email: m.email,
          isNew: true
        };
      });

      await this.groupService.addGroup(
        this.groupName,
        this.groupDescription,
        membersPayload,
        this.selectedCurrency
      );

      this.groupName = '';
      this.groupDescription = '';
      this.newMember = '';
      this.selectedMembers = [];
      this.searchResults = [];

      this.openModal('Success', 'Group created successfully.', 'success');
    } catch {
      this.openModal('Error', 'Unable to create group.', 'error');
    }
  }

  async showQrCode(group: any) {
    try {
      this.qrCodeurl = await this.groupService.getGroupQRCode(group._id);
    } catch (error) {
      console.error(error);

      this.openModal('Error', 'Unable to generate QR Code.', 'error');
    }
  }

  closeQrCode() {
    this.qrCodeurl = null;
  }

  async copyInviteCode(inviteCode: string) {
    try {
      await navigator.clipboard.writeText(inviteCode);

      this.openModal('Copied', 'Invite code copied to clipboard.', 'success');
    } catch {
      this.openModal('Error', 'Unable to copy invite code.', 'error');
    }
  }

  private async buildSearchResults(query: string): Promise<UserSearch[]> {
    const input = query.trim();
    if (!input) {
      return [];
    }

    const results = await this.groupService.searchUsers(input);
    let customUser: UserSearch;

    if (input.includes('@')) {
      const parts = input.split('@');
      customUser = {
        username: parts[0],
        email: input,
        isNew: true
      };
    } else {
      const emailPrefix = input.toLowerCase().replace(/[^a-z0-9]/g, '');
      customUser = {
        username: input,
        email: `${emailPrefix}_temp@fairshare.fake`,
        isNew: true
      };
    }

    const filteredResults = results.filter(
      (r) => r.email.toLowerCase() !== customUser.email.toLowerCase()
    );

    return [customUser, ...filteredResults];
  }

  async searchUser() {
    const query = this.newMember.trim();
    if (!query) {
      this.searchResults = [];
      return;
    }

    try {
      const results = await this.buildSearchResults(query);
      if (this.newMember.trim() === query) {
        this.searchResults = results;
      }
    } catch (error) {
      console.error(error);
      this.searchResults = [];
    }
  }

  async searchManageUser() {
    const query = this.manageNewMember.trim();
    if (!query) {
      this.manageSearchResults = [];
      return;
    }

    try {
      const results = await this.buildSearchResults(query);
      if (this.manageNewMember.trim() === query) {
        this.manageSearchResults = results;
      }
    } catch (error) {
      console.error(error);
      this.manageSearchResults = [];
    }
  }

  selectUser(user: UserSearch) {
    if (
      this.selectedMembers.find((m) => {
        if (user._id && m._id) {
          return m._id === user._id;
        }
        return m.email.toLowerCase() === user.email.toLowerCase();
      })
    ) {
      return;
    }

    this.selectedMembers.push(user);

    this.newMember = '';

    this.searchResults = [];
  }

  removeSelectedUser(user: UserSearch) {
    this.selectedMembers = this.selectedMembers.filter((m) => {
      if (user._id && m._id) {
        return m._id !== user._id;
      }
      return m.email.toLowerCase() !== user.email.toLowerCase();
    });
  }

  manageGroup(group: any) {
    this.selectedGroupForManage = group;
    this.manageNewMember = '';
    this.manageSearchResults = [];
  }

  async addMemberToGroup(user: UserSearch) {
    if (!this.selectedGroupForManage) return;
    try {
      const memberParam = user._id ? user._id : { username: user.username, email: user.email, isNew: true };
      await this.groupService.addMember(
        this.selectedGroupForManage._id,
        memberParam,
      );

      this.manageNewMember = '';
      this.manageSearchResults = [];
    } catch (error: any) {
      console.error(error);
      this.openModal(
        'Error',
        error?.error?.message || 'Unable to add member.',
        'error'
      );
    }
  }

  async removeMember(group: any, member: any) {
    try {
      await this.groupService.removeMember(group._id, member.user._id);
    } catch (error: any) {
      console.error(error);
      this.openModal(
        'Error',
        error?.error?.message || 'Unable to remove member.',
        'error'
      );
    }
  }

  removeGroup(group: any) {
    this.groupToDelete = group;
    this.modalTitle = 'Confirm Delete';
    this.modalMessage = `Are you sure you want to delete "${group.name}"? This will also delete all associated expenses.`;
    this.modalType = 'warning';
    this.isConfirmMode = true;
    this.isModalOpen = true;
  }

  async executeDeleteGroup(group: any) {
    try {
      await this.groupService.deleteGroup(group._id);
      this.openModal('Success', 'Group deleted successfully.', 'success');
    } catch {
      this.openModal('Error', 'Unable to delete group.', 'error');
    } finally {
      this.groupToDelete = null;
    }
  }

  isOwner(group: any): boolean {
    if (!this.currentUser || !group.members) {
      return false;
    }
    const member = group.members.find((m: any) => {
      const memberId = m.user?._id || m.user?.id || m.user;
      const currentId = this.currentUser._id || this.currentUser.id;
      return memberId && currentId && memberId.toString() === currentId.toString();
    });
    return member?.role === 'owner';
  }

  backtoDashboard() {
    this.router.navigate(['/dashboard']);
  }
}
