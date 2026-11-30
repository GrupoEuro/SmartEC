import { Injectable, inject } from '@angular/core';
import { combineLatest, map, Observable } from 'rxjs';
import { HelpContentService, HelpTopic } from './help-content.service';
import { HelpGlossaryService, GlossaryTerm } from './help-glossary.service';

export interface HelpSearchResult {
    topics: HelpTopic[];
    terms: GlossaryTerm[];
}

@Injectable({
    providedIn: 'root'
})
export class HelpSearchService {
    private helpService = inject(HelpContentService);
    private glossaryService = inject(HelpGlossaryService);

    search(query: string): Observable<HelpSearchResult> {
        return combineLatest([
            this.helpService.getTopics(),
            this.glossaryService.getTerms()
        ]).pipe(
            map(([topics, terms]) => {
                const q = this.normalize(query);

                if (!q || q.length < 2) {
                    return { topics: [], terms: [] };
                }

                const filteredTopics = topics.filter(t =>
                    this.normalize(t.title).includes(q) ||
                    this.normalize(t.description).includes(q) ||
                    this.normalize(t.categoryLabel).includes(q) ||
                    (t.moduleNumber && this.normalize(t.moduleNumber).includes(q)) ||
                    t.tags?.some(tag => this.normalize(tag).includes(q)) ||
                    this.normalize(this.stripHtml(t.content)).includes(q)
                );

                const filteredTerms = terms.filter(t =>
                    this.normalize(t.term).includes(q) ||
                    this.normalize(t.definition).includes(q) ||
                    (t.acronym && this.normalize(t.acronym).includes(q)) ||
                    t.tags?.some(tag => this.normalize(tag).includes(q))
                );

                return { topics: filteredTopics, terms: filteredTerms };
            })
        );
    }

    private normalize(text: string): string {
        return (text || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim();
    }

    private stripHtml(html: string): string {
        return (html || '').replace(/<[^>]*>?/gm, ' ');
    }
}
